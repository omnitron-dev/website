---
sidebar_position: 3
id: "vi/community/changelog"
slug: "/vi/docs/community/changelog"
title: "Ghi chú phát hành"
description: "Những thay đổi đã phát hành trong Omnitron, nơi tìm mã nguồn tương ứng và cách lập kế hoạch nâng cấp."
locale: "vi"
canonicalId: "community/changelog"
canonicalSha256: "986bfe3c474ed634"
---

# Ghi chú phát hành {#release-notes}

[Chỉ mục API](../reference/api-index.mdx) bao quát 35 gói trong
[Omnitron 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46).
Trang này nêu bật các thay đổi ảnh hưởng đến quá trình thiết lập, mã nguồn ứng dụng và vận hành.
Để xem mọi bản phát hành, hãy tham khảo [nhật ký thay đổi đầy đủ](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md).

## Những gì đã phát hành trong 0.4.46 {#where-to-find-release-notes}

| Lĩnh vực | Nội dung cần kiểm tra |
| --- | --- |
| Lưu trữ bền vững các phê duyệt bộ nhớ có giới hạn và đối soát các tác vụ bị gián đoạn | [`openStorageJournal` và `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) trên `@omnitron-dev/omnitron/storage-batch` cho phép các bộ lập lịch tin cậy lưu trữ bền vững các phê duyệt có giới hạn được niêm phong bằng HMAC (mặc định `1024` mục, hạn mức `25.75 MiB`, `StorageJournalFullError`), đặt trước dung lượng dùng chung với `observedSettlement: true` và tất toán mới sau khi ghi (`settleStorage({ ticket, outcome, snapshot })`), xác minh chủ sở hữu hiện tại trước khi tất toán, giữ nguyên quyền đủ điều kiện tất toán nếu quyền truy cập hết hạn ở lần đọc biên nhận cuối cùng, và khôi phục công việc bị gián đoạn theo ID nghiệp vụ (`reconcile`). Yêu cầu thư mục POSIX riêng tư `0700` và chế độ phòng vệ `node:sqlite` (mốc nền tảng đã kiểm thử: Node.js `24.13.0`, [tính tương thích](../reference/compatibility.md)). |
| Bảo vệ dung lượng dự phòng của máy chủ ảo trong quá trình nạp metrics và giới hạn các lượt scrape Prometheus | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) kiểm tra các gốc lưu trữ `vm` và `backing` và trừ đi các khoản đặt trước chưa tất toán trước khi mở giao dịch ghi metrics vào PostgreSQL (giữ lại thêm `1/16` dung lượng dự phòng trong khi tác vụ lưu giữ vẫn tiếp tục chạy), điều chỉnh nhịp độ lưu trữ với độ trễ chuyển trạng thái `3×`/`2×` (`60 s` khi chịu áp lực, `5 s` cho các lượt scrape `/metrics` đồng thời khi còn dư nhiều tài nguyên), báo cáo `sampledOut` rõ ràng trong [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) mà không phát cảnh báo, và loại trừ các gauge scrape của exporter khỏi `getLatest()` / `getSnapshot()`. [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) bổ sung `IMetricsStorage.archiveObservation?`, `MetricsStorageStatus.sampledOut?`, cơ chế thử lại auto-flush theo backoff có giới hạn tới `flushInterval`, và `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`. |
| Ghim đích S3 và thực thi biên nhận ghi/xóa rõ ràng trong `titan-storage` | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) bổ sung `S3Destination`, `S3Adapter.createVerified` và `assertDestination` để ghim bucket, origin HTTP/HTTPS tường minh, region và chế độ định địa chỉ trước mỗi yêu cầu và mỗi lần thử lại; bổ sung [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads) (`S3PutOutcomeUnknownError` khi xảy ra lỗi mơ hồ sau khi gửi yêu cầu, `S3PutAcknowledgementError` khi thiếu hoặc rỗng ETag); và thực thi hạch toán khóa 1-1 nghiêm ngặt theo từng batch trong [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts). |
| Tách biệt các lần đọc ban đầu, làm mới và trang trống trong Prism `AdminDataTable` | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) bổ sung các tùy chọn chọn tham gia `refreshing`, `loadingLabel`, `refreshingLabel`, `paginationLabels.emptyPage` và `paginationLabels.previousPage`: giữ các trang đang chờ ở trạng thái trung lập bằng cách ẩn tổng số sớm, giữ các hàng đã xác nhận ở chế độ chỉ đọc với `inert` kết hợp chặn portal ở pha capture trong khi làm mới (giữ nguyên `Tab`/`Escape`), yêu cầu phía gọi xóa các hàng và chuyển sang `loading` khi thay đổi truy vấn hoặc phạm vi, và giữ lại điều hướng lùi `Previous page` trên các trang sau bị trống. |
| Xác minh commit SHA-1/SHA-256 của consumer và giữ lại một bản vá rollback Prism cho lần chuyển đổi đầu tiên | [Các chuyển đổi SDK và `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) xác minh đầy đủ Git object ID của consumer ở cả SHA-1 (40 ký tự hex) và SHA-256 (64 ký tự hex) trong khi vẫn giữ các commit framework ở dạng SHA-1; lần chuyển đổi registry có phạm vi đầu tiên khi chưa có biên nhận SDK trước đó có thể giữ lại đúng một bản vá `@omnitron-dev/prism` đã commit để rollback (`plan.before.rollbackPatch` và [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts) trên `@omnitron-dev/omnitron/source-layout`), và các mục gói lockfile chỉ có integrity được mô hình hóa tường minh. |

## Những gì đã phát hành trong 0.4.45 {#release-0-4-45}

| Lĩnh vực | Nội dung cần kiểm tra |
| --- | --- |
| Tăng cường kiểm soát nạp lưu trữ cục bộ, probe gốc và khôi phục Docker | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) và [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) kiểm soát mức tăng trưởng đồng thời của đĩa và MinIO bằng các lượt đặt trước bền vững của controller; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) kiểm tra các volume đã gắn theo yêu cầu; các probe Docker gốc (`probe-unverified`) cùng **Check space** / **Not ready** trên Console xác minh các kiểm tra sức khỏe container mới; cơ chế khôi phục Docker cục bộ exit-255 và [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) khôi phục các cổng checkout. |
| Bổ sung chính sách dung lượng cụm, giữ vị trí đặt Fleet và nâng cấp quy trình Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) và [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) tính toán ngân sách replica và tạm dừng cập nhật cuốn chiếu trước khi vượt qua dung lượng dự phòng. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) quản lý các lệnh giữ vị trí đặt theo endpoint chính xác (`OmnitronFleet`: 9 phương thức). [Console](../omnitron/console.md) bổ sung các nhóm bảng điều khiển thu gọn được **By project**, liên kết `?tab=` có thể đánh dấu trang trong Settings và Backups, trình đọc lịch sử metrics dùng chung, **Replica capacity**, **Remove registration**, **Releases → Prune** theo phạm vi kèm digest rà soát, và cô lập bản nháp Studio theo từng cuộc hội thoại. |
| Thống nhất triển khai không cần giám sát, nâng cấp Linux trực tiếp và tái chứng thực SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) và `xec update host-auto` điều phối việc thay thế hệ thống Linux A→C nguội trực tiếp (bao gồm systemd 249 và khôi phục `observe-prepare`/`observe` thông qua `service system-preview` và `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) và `sdk status --explain` xác nhận các lần khởi chạy bảo toàn và các chỉnh sửa `staticCheckoutFiles` trên biên nhận APFS-UUID. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) xác thực các lượt di trú bản phát hành cục bộ đã chuẩn bị sẵn, và `--add-application` / `--return-expansion` cho phép mở rộng một ứng dụng có thể hoàn tác. |
| Siết chặt chuyển đổi dự phòng, thời hạn, luồng, metrics, lưu trữ và PM trên Titan | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) nay thực hiện một lần thử theo mặc định và yêu cầu `hints.idempotent: true` theo từng lời gọi để chuyển đổi dự phòng; bổ sung `setBackendDraining`, `hints.signal` và `getBackendCallFailure`. Các transport HTTP thực thi thời hạn `min(requestTimeout, hints.timeout)` với `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) bổ sung token đọc ES256 theo phạm vi phương thức, [`PreparedWork`](../titan/application/shutdown.md) kiểm soát `activation: 'after-ready'`, và [`checkResponseCompatibility`](../titan/validation/contracts.md) kiểm tra thứ tự triển khai cuốn chiếu. [`titan-metrics`](../titan/modules/metrics.mdx) bổ sung `maxSeries` có giới hạn (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, ngân sách nhãn tiền bộ đệm và siết chặt quyền `MetricsRpcService`; [`titan-storage`](../titan/modules/storage.md) sửa lỗi lan truyền ngoại lệ của `S3Adapter.exists()` và bổ sung `AbortSignal` cùng `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) triển khai `heartbeat.maxMissed` và bàn giao tiến trình sinh chưa được xác nhận; [`titan-notifications`](../titan/modules/notifications.mdx) bổ sung `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) đóng Redis độc lập do module sở hữu khi hủy. |
| Xác nhận đăng ký Netron, phiên bản đọc và tăng cường Prism/Lumen | [`netron-react`](../frontend/netron/react.md) bổ sung `QueryRead` (`lastReadRevision`, `isReadConfirmed`), các observer `useQuery` bị vô hiệu hóa thụ động không có `queryFn`, và `useSubscription` WebSocket gốc có xác nhận (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) bổ sung rút tải theo backend định danh, `HttpRefusalError`, đóng khung `WebSocketPeer` theo vị trí và tăng cường bầu chọn leader đa tab (bàn giao `pagehide`/`freeze`, heartbeat, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) giới hạn các lần thử lại HTTP mặc định cho các phương thức an toàn (`GET`/`HEAD`/`OPTIONS`) và từ chối phản hồi JSON không đọc được, tái xuất `EmptyConfig`/`DashboardBlockLabels` từ `/blocks`, bổ sung `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, `Tabs.compactBelow` đáp ứng linh hoạt, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` và `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) xác thực các neo tìm kiếm và hiển thị các bản dịch chương còn thiếu (`resolveSearchSelection`). |

## Những gì đã phát hành trong 0.4.44 {#release-0-4-44}

- **0.4.44** giới thiệu các lượt đặt trước theo lô cho bộ nhớ cục bộ có giới hạn (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, cơ chế thử lại HTTP trên Prism chỉ dành cho phương thức an toàn, các đăng ký WebSocket gốc có xác nhận và phiên bản `QueryRead`. **0.4.45** hoàn thiện đường dẫn triển khai Linux A→C trực tiếp, các lượt di trú bản phát hành cục bộ đã chuẩn bị sẵn (`infra migrate --release --ledger`), biên nhận SDK theo UUID volume APFS trên macOS, phân nhóm **By project** và chẩn đoán **Check space** / **Not ready** trên Console, đồng thời nâng cấp các phiên bản ghim workspace lên pnpm `12.31.0`, Xec `^0.13.11` và Kysera `0.10.8`.

## Những điểm mới trong 0.4.43 {#release-0-4-43}

| Lĩnh vực | Nội dung cần kiểm tra |
| --- | --- |
| Tăng cường kiểm tra sức khỏe Docker JSON-RPC và thông tin xác thực probe | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) bổ sung các tùy chọn opt-in `boundedProbe`, `requireResult`, `probeNetrcFile` và `probeNetrcAuth` (`'basic' \| 'digest'`), kết hợp với [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) báo cáo `startedAt` và `healthCheck` (`{ completedAt, exitCode }`) được lọc theo lần khởi tạo container hiện tại. |
| Giới hạn thời gian release gate, song song hóa lưu giữ SDK và truy vết baseline của registry | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) thiết lập thời hạn cho từng gate (`1..1440` phút, mặc định `120` phút) gắn với Git và được kiểm tra lại trước mỗi gate. Quá trình lưu giữ SDK sao chép và băm song song với đầu ra tiến trình mỗi 2 giây, [`sdk status --stack`](../omnitron/cli.md#development-sdk) xác minh chuỗi các bản cập nhật `local-sync` đã được chấp nhận (`registrySdk`), và [bàn giao backend](../omnitron/backend-handoff.md#replace-the-backend) xác minh cả artifact ứng viên lẫn artifact rollback cùng các checkpoint `prepareBinding` của guardian. |
| Kết hợp các công cụ Lumen MCP và hủy các tác vụ tô sáng/quét cũ | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) gắn các công cụ và tài nguyên của Lumen vào một `McpServer` thuộc sở hữu ứng dụng với giới hạn 128 phần tử cho mỗi công cụ và rollback xung đột nguyên tử. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) chấp nhận `{ signal }`, `CodeBlock` hủy các lần tô sáng đã bị thay thế và thu gọn phần đuôi chưa được định kiểu, `DocumentCode` làm mới tăng dần, và [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) hủy các lượt quét SQL đã bị hủy tại ranh giới trang. |
| Siết chặt các đảm bảo về cache, health, cơ sở dữ liệu, scheduler và sự kiện của Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) gộp các lượt kiểm tra được cache đồng thời theo từng thế hệ và cô lập các probe driver DB/Redis bị bỏ dở. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) rào chắn các giao dịch lồng nhau/bên ngoài và giới hạn việc thử lại hoàn tất PostgreSQL ở các mã lỗi trực tiếp `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) bổ sung `context.preventRetry()`, `observerTimeout` và `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) bổ sung `getL2TagStats()`, ghi tràn chỉ vào L1 ở ngưỡng 50.000 cặp tag, `IL2CacheAdapter.expiresAt`, ghi ngược tuần tự hóa với thời hạn tuyệt đối và rào chắn decorator. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) chụp nhanh danh sách listener đã xác nhận sau các interceptor `before` và xác minh phiên bản `@omnitron-dev/eventemitter` khớp nhau. |
| Cô lập các lượt đọc nhạy cảm trên trình duyệt và tăng cường bảo mật transport của Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (và `useNetronSensitiveQuery` trong `@omnitron-dev/prism/netron`) xóa dữ liệu riêng tư một cách đồng bộ khi xảy ra `pagehide`, ẩn tab hoặc tùy chọn mất tiêu điểm cửa sổ (window blur) và không tham gia vào quá trình SSR dehydration. [`RetryManager`](../frontend/netron/errors.md#retry-classification) mặc định hiện yêu cầu `idempotent: true` cho HTTP `429`, thử lại xác thực HTTP yêu cầu `preRpc401` hoặc `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) áp đặt mức sàn `Retry-After`, và [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) chỉ lazy-load transport đã cấu hình. |
| Thu gọn bundle route của Prism và cải thiện khả năng tiếp cận (accessibility) | Prism bổ sung chín subpath chuyên biệt bao gồm [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) cố định hướng LTR, [`/update-monitor`](../frontend/prism/components.md#update-notices) và [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components) trung lập với máy chủ, [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) và [`/components/emoji`](../frontend/prism/components.md#content); bổ sung [`ComparisonScale`](../frontend/prism/components.md#table) và [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); đồng thời lazy-load MapLibre, PMTiles và các trường `DateRangePicker` theo nhu cầu. |

## Những điểm mới trong 0.4.42 {#release-0-4-42}

- Lumen áp dụng các style được kết xuất từ máy chủ trước khi các component dùng chung khởi tạo bộ nhớ đệm. Các ví dụ tương tác vẫn được tải theo nhu cầu.
- Netron React và Prism có thể chia sẻ các lượt đọc đồng thời trong một phạm vi truy cập tường minh. Titan báo cáo các bộ đếm tiếp nhận và quan sát các cửa sổ thử lại.
- Quản trị viên có thể đặt lại riêng biệt số liệu đo lường và nhật ký vận hành trong CLI hoặc Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Xem xét thay đổi gateway cục bộ sau khi khởi động nguội (cold start) mà không cần khởi chạy các ứng dụng. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Những điểm mới trong 0.4.41 {#release-0-4-41}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Diễn tập migration PostgreSQL dạng bổ sung với một chủ sở hữu dữ liệu độc lập | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) và `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) xác minh các bản phát hành hiện hành, ứng viên và bản trả về tương thích dựa trên một chủ sở hữu dữ liệu PostgreSQL chuyên biệt (`OmnitronPreservedDataOwner`) với rào chắn trình ghi, kiểm tra phân vùng hằng tháng và biên nhận khôi phục bền vững. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) chuẩn bị bản trả về handler cùng SDK và `reviewRegistryCliRelease` xác minh các chương trình migration registry lịch sử. |
| Chạy tác vụ PostgreSQL trực tuyến giữa các migration đã commit | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) bổ sung các callback `afterMigration` và `afterMigrationPrefix` dùng chung một session advisory lock, `MigrationSqlClient` mượn, Kysely `db` mượn và `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` áp dụng tiền tố bao gồm cả đích. |
| Cộng tác trên tài liệu trực tiếp và các quy trình đánh giá có cấu trúc | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) mở rộng `LumenService` lên 38 phương thức RPC qua 14 migration (`lumen_001`–`lumen_014`): chỉnh sửa vùng chọn với con trỏ có thể tiếp tục, lịch sử phiên bản và khôi phục, thảo luận gắn neo và nhắc tên, đề xuất, tuyến/giai đoạn/túc số/nhắc nhở/leo thang/cân bằng lại đánh giá có điều kiện, luồng tổng quan/phân tích đánh giá, xác nhận đã đọc hộp thư cá nhân và đồng bộ vùng chọn Redis đa thực thể (`createRedisLiveEditBus`). [Không gian làm việc nghiên cứu của Prism](../frontend/prism/research.md) bổ sung `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, phương trình/bảng TipTap trực quan và `useKnowledgeNavigation`. |
| Ánh xạ vùng chọn DOM sang mã nguồn Markdown và theo dõi các phương án chứng minh toán học | `@omnitron-dev/lumen-ast` bổ sung `projectTextRange` để chiếu chính xác từ mã nguồn sang văn bản theo UTF-16 ([Soạn thảo](../lumen/authoring.md#programmatic-ast-and-ui)), và `@omnitron-dev/lumen` bổ sung các ấn phẩm toán học `CorpusGraph` và tính toán lại hỗ trợ đa chứng minh ([Tổng quan về Lumen](../lumen/overview.md#mathematical-publications)). |
| Xóa bộ nhớ đệm cũ khi thu hồi quyền truy cập | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) xóa cả mục truy vấn thông thường lẫn truy vấn vô hạn và `keepPreviousData` khi nhận phản hồi 401/403 cuối cùng, đồng thời hủy các lượt đọc đang chờ khi gọi `setError`; `@omnitron-dev/netron-browser/middleware` (và `@omnitron-dev/prism/netron`) xuất `errorStatus` cùng với `isAuthError`. |
| Phân loại cảnh báo, luồng, container, trace và bảng điều khiển trong [Console](../omnitron/console.md) | Hộp thư thông báo cảnh báo và luồng hợp nhất (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` và `ReviewDialog` của Prism), cơ chế bảo vệ phiên bản lạc quan cho quy tắc cảnh báo (`expectedRevision`), ràng buộc `expectedContainerId` cho các tác vụ container, điều hướng từ Logs sang Traces, tìm kiếm dự án và pipeline, hết hạn trạng thái sẵn sàng cũ và chỉnh sửa bảng điều khiển bằng bàn phím. |

## Những điểm mới trong 0.4.40 {#release-0-4-40}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Kiểm tra bản sao lưu và phạm vi không gian làm việc trong [Console](../omnitron/console.md#backups) | Thanh bên và bảng lệnh nhóm các tác vụ controller và dự án thành năm phần. Trang **Bản sao lưu** mới (`/backups`) hiển thị mức độ bao phủ, các bản ghi lưu trữ có thể tìm kiếm và biên nhận thao tác. Việc chỉnh sửa đích SSH của một node sẽ xóa thông tin xác thực trước đó và yêu cầu chọn lại một cách tường minh. |
| Tải lại một module Lua của gateway cục bộ | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) kiểm tra một thay đổi `lua/*.lua` giữa hai commit Git đối chiếu với các tệp đang được gắn trực tiếp và xác minh các worker OpenResty thay thế trong khi vẫn giữ nguyên container. |
| Khôi phục lượt tải lên gateway trực tiếp bị từ chối | Bên nhận ghi các gói lưu trữ đến dưới quyền tài khoản dịch vụ đã đăng ký (`0600`) và xác thực danh tính tệp trước khi phát hành. [Staging gateway](../omnitron/releases.md#prepare-gateway) hỗ trợ một lần thử lại chỉ dành cho nội dung tĩnh đã được xem xét sau khi bị từ chối. |
| Tiếp tục quá trình bàn giao backend bị gián đoạn | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) kiểm tra ở chế độ chỉ đọc một lần kích hoạt bị gián đoạn. Các bản cài đặt người dùng macOS được quản lý sẽ xác minh trạng thái giám sát đã dỡ bỏ và hỗ trợ [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) sau khi nguồn đã khôi phục thoát. |
| Giới hạn thời gian tắt máy nhẹ nhàng trong [Titan](../titan/application/shutdown.md#appstop-options) | Lệnh gọi trực tiếp `app.stop({ timeout })` dùng chung một thời hạn đơn điệu xuyên suốt các giai đoạn rút tải, hook, tác vụ tắt, giải phóng tài nguyên, dừng Netron và các trình xử lý dọn dẹp. |
| Giữ tiêu điểm và cuộn trang ổn định trong giao diện người dùng | [`MobileSidenav` của Prism](../frontend/prism/layouts.md#behaviour) đóng ngăn kéo và giải phóng bẫy tiêu điểm (focus trap) cùng khóa cuộn khi giao diện desktop tiếp quản. [Đồ thị tri thức](../frontend/prism/components.md#knowledgegraph) gắn nhãn hộp thoại mở rộng theo tiêu đề của nó và trả tiêu điểm về nút Mở rộng. [Các tab Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) giữ các bảng đang được chọn tiêu điểm hoạt động trong quá trình hydration và trì hoãn việc thu gọn bảng trong khi nhấn con trỏ. |

## Những điểm mới trong 0.4.39 {#release-0-4-39}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Commit một [lô sự kiện Titan](../titan/modules/events.mdx#transactions) | Thao tác commit hiện chờ từng xác nhận (acknowledgement) và dừng lại khi gặp lỗi. Chỉ sử dụng mỗi lô một lần và đối soát lại các tác động trước đó. |
| Giữ nguyên công việc chưa lưu | [Thông báo cập nhật của Prism](../frontend/prism/components.md#update-notices) tách biệt bản dựng mới khỏi lỗi tải tài nguyên. [Console](../omnitron/console.md#publishing-console-updates) cung cấp tùy chọn tải lại trong khi vẫn giữ các trình chỉnh sửa. |
| Chẩn đoán lần khởi động lại | Sử dụng [thế hệ khởi chạy](../omnitron/console.md#which-launch) khi đọc trạng thái sẵn sàng. Lịch sử nhật ký có thể kéo dài qua các lần khởi động lại. Việc từ chối truy cập sẽ xóa các bản chụp (snapshot) bị ảnh hưởng. |
| Cải thiện thời gian hiển thị đầu tiên (first paint) | [Bố cục Lumen](../lumen/this-site.md#client-asset-url) có thể tải trước phông chữ có dấu vân tay (fingerprinted) và chia sẻ các URL CSS giống hệt nhau. Prism định vị trang đang hoạt động trong thanh bên trước khi kích hoạt. |
| Xem xét một nhánh mới hơn | [Ghim cả hai phiên bản mã nguồn](../omnitron/releases.md#published-source) cho một lần cập nhật duy nhất. Bản checkout đã đăng ký vẫn được giữ nguyên tại chỗ. |
| Xác minh bằng chứng hạ tầng trước đó | [Kiểm tra điểm gắn (mount checks)](../omnitron/backend-handoff.md#historical-mounts) có thể xác thực toàn bộ biên nhận lịch sử bằng cùng một phép quan sát Docker. Quá trình phân phối gốc (native delivery) phân bổ ngân sách cho cả việc xác thực lẫn giải nén gói lưu trữ. |

## Những thay đổi trong phiên bản 0.4.38 {#release-0-4-38}

| Tác vụ | Thay đổi |
| --- | --- |
| Cài đặt gói | Máy trạm và CI có thể [tải gói không cần đăng nhập](../getting-started/package-registry.md). Việc phát hành vẫn yêu cầu trình phát hành được quản lý. |
| Xác nhận phân phối sự kiện cục bộ | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) cho phép producer chờ các listener tức thì trước khi đánh dấu một mục outbox là đã phân phối. Consumer vẫn cần xử lý các bản sao trùng lặp. |
| Cập nhật gateway | Một [thay đổi gateway](../omnitron/releases.md#prepare-gateway) đã được rà soát có thể chuẩn bị sẵn một module OpenResty Lua hiện có trên các host tương thích. Quá trình rà soát bao gồm các worker đang chạy, cả hai cây thư mục và bản phát hành hoàn trả. |
| Đánh giá lần khởi chạy thất bại | Đường dẫn triển khai được giữ lại sẽ kiểm tra kết quả HTTP probe mới nhất. Việc nhìn thấy cùng một lỗi đã lưu cache nhiều lần không thể cấp quyền rollback. |
| Khôi phục phát hành | Nếu chỉ thiếu bản phát hành GitHub, hãy [xác minh không gian làm việc phát hành ban đầu](./contributing.md#browser-approval-for-a-package-batch) trước khi sửa chữa. |

## Các thay đổi gần đây theo tác vụ {#recent-changes}

- **0.4.37** đặt việc bảo toàn hạ tầng làm mặc định cho các bản cập nhật Xec stack.
  Các gateway trực tiếp hiện có thể chuẩn bị sẵn các tài nguyên tĩnh mới trước khi
  chuyển đổi. Hãy kiểm tra [kiểm duyệt phát hành](../omnitron/releases.md) trước.
- **0.4.35–0.4.36** bổ sung quy trình chuyển đổi registry SDK đã được rà soát và
  chuẩn bị snapshot rollback trong khi các ứng dụng vẫn tiếp tục chạy.
- **0.4.32** bổ sung tính năng sao chép mã nguồn hỗ trợ điều hướng bằng bàn phím
  trong Lumen. Netron React bổ sung tính năng xóa truy vấn và xóa cache cho các view đã mount.

## Những thay đổi trong phiên bản 0.4.17 {#release-0-4-17}

| Lĩnh vực | Thay đổi dành cho bạn |
| --- | --- |
| Khôi phục quyền truy cập | Chủ sở hữu cài đặt có thể đăng ký passkey và lưu giữ các mã dùng một lần ngoại tuyến. Một ứng dụng đã ghép nối sau đó có thể thay thế mật khẩu của chủ sở hữu và thu hồi các phiên trước đó. [Khôi phục quyền chủ sở hữu](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK dự án | Một bản phát hành có thể yêu cầu các tệp lưu trữ SDK được commit cùng với ứng dụng. Sau khi phát triển cục bộ, hãy khôi phục bản phân phối đó bằng `omnitron sdk vendored` và xác minh các tệp đã cài đặt bằng `omnitron sdk status`. [Lựa chọn SDK](../omnitron/releases.md) |
| Lưu trữ đối tượng | Các thao tác sao chép S3 giữ nguyên các khóa chứa Unicode, khoảng trắng và chuỗi thoát phần trăm nguyên văn. [Thao tác lưu trữ](../titan/modules/storage.md#operations) |

## Những thay đổi trong phiên bản 0.4.16 {#release-0-4-16}

| Lĩnh vực | Thay đổi dành cho bạn |
| --- | --- |
| Triển khai từ xa | Khi kết nối bị ngắt, controller có thể sử dụng kết quả khởi động của node nhận và các tệp đã kiểm tra để thử lại. Quá trình khởi động một phần sẽ báo cáo các ứng dụng đã trực tuyến. [Khôi phục triển khai](../omnitron/releases.md) |
| Tài liệu | Lumen giữ nguyên tiêu đề bảng và căn lề cột trên HTML, Markdown và PDF. Chú thích trong mã nguồn vẫn dễ đọc ở cả hai giao diện sáng/tối. Breadcrumb tuân theo giao diện đang hoạt động ngay từ trang được kết xuất đầu tiên. [Lumen](../lumen/architecture.md) |
| Ứng dụng React | Prism giữ nguyên trạng thái của component con khi danh sách provider được dựng lại. Netron cô lập các phiên bộ nhớ mặc định theo từng client và tôn trọng bộ nhớ trình duyệt được chỉ định rõ ràng trong React client và authentication provider của nó. [Netron cho React](../frontend/netron/multi-backend.md) |
| Thông báo | Việc đóng Rotif trong quá trình khởi động sẽ giải phóng các publisher đang chờ. Các đăng ký đa tiến trình giữ nguyên đầy đủ các mẫu kênh. [Thông báo Titan](../titan/modules/notifications.mdx) |

## Những thay đổi trong phiên bản 0.4.15 {#release-0-4-15}

| Nếu bạn muốn… | Bắt đầu tại đây |
| --- | --- |
| Làm việc với nhiều agent trong một dự án | Tạo một room, chọn lead và kết nối các adapter cục bộ. Các thành viên có thể chia sẻ ghi chú và nhận nhiệm vụ. [Agent Studio](../omnitron/studio.md#team-room) |
| Tự động hóa một tác vụ vận hành | Vẽ một luồng, xem trước sự kiện mẫu và rà soát bản sửa đổi tiếp theo trước khi kích hoạt. Một controller đã đăng ký khác có thể nhận bản nháp chưa kích hoạt để tự rà soát. [Luồng sự kiện](../omnitron/flows.md) |
| Tìm hiểu lý do một node phát cảnh báo lưu trữ | Kiểm tra các quan sát về RAID và NVMe của Linux node đang báo cáo trong Console. [Tình trạng lưu trữ host](../omnitron/diagnostics.md#host-storage-health) |
| Xây dựng trang tài liệu | Lumen nhường luồng xử lý giữa các trang trong quá trình kết xuất song song và có thể phục vụ một thế hệ đã xuất bản mà không cần tải trình kết xuất của nó. [Kết xuất tập dữ liệu lớn](../lumen/architecture.md#rendering-a-large-corpus) |

Bản phát hành này cũng bao gồm các bản cập nhật cho controller, chính sách lưu giữ bản phát hành, Netron React và Prism. Để xem danh sách đầy đủ và các bản phát hành trước đó, hãy đọc [nhật ký thay đổi của kho lưu trữ](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md).

## Đối chiếu bản cài đặt với mã nguồn {#versioning-policy}

1. Kiểm tra gói đã cài đặt bằng `npm ls @omnitron-dev/titan`, hoặc thay thế bằng gói mà ứng dụng của bạn sử dụng.
2. Mở Git tag tương ứng. Các tệp manifest của tag đó khai báo các runtime được hỗ trợ và dải phiên bản peer dependency.
3. Đối với các thay đổi được mô tả là **main**, hãy kiểm tra commit được nêu trước khi phụ thuộc vào chúng. **Design proposal** (Đề xuất thiết kế) xác định một đặc tả vẫn còn phần việc cần triển khai.

### Cách phiên bản các gói đồng bộ với nhau {#per-package-versioning}

Quy trình phát hành Xec sẽ chuyển các ghi chú **Unreleased** đã soạn thảo vào phần được gắn phiên bản khi chuẩn bị một bản phát hành. Kho lưu trữ sử dụng một phiên bản phát hành duy nhất cho toàn bộ tập gói được xuất bản. Các dự án độc lập như Xec và Kysera có lịch sử phát hành riêng. [Quy trình phát hành](./contributing.md#release-process)

### Khả năng tương thích trước bản 1.0 {#pre-10-exception}

Một bản phát hành phụ (minor release) trước 1.0 có thể thay đổi các giao ước công khai. Hãy kiểm tra cả client và server cùng lúc khi nâng cấp các dịch vụ được triển khai độc lập.

## Lập kế hoạch nâng cấp {#upgrade-guides}

Hãy đọc các mục nhật ký thay đổi ở giữa, cố định đồ thị phụ thuộc của bạn và kiểm thử các đường dẫn mà dự án của bạn sử dụng. Một bản cập nhật runtime cũng cần có bản dựng ứng dụng tương thích và phương án khôi phục đã được kiểm thử. [Khả năng tương thích](../reference/compatibility.md) · [Cập nhật runtime](../omnitron/cli.md#local-runtime-updates)

### Xác định các thay đổi phá vỡ tương thích {#breaking-change-communication}

So sánh nhật ký thay đổi giữa hai tag, các khai báo công khai và ghi chú di trú cho các đường dẫn mà ứng dụng của bạn sử dụng. Các [hướng dẫn di trú](../titan/migrations/index.md) mô tả chi tiết các bước chuyển đổi cụ thể và xác định các thiết kế được đề xuất.

### Kiểm tra phạm vi hỗ trợ {#support-windows}

Để biết các yêu cầu về runtime, hãy tham khảo [Khả năng tương thích](../reference/compatibility.md). [Chính sách bảo mật](./security.md#supported-versions) xác định các dòng phát hành được hỗ trợ cho việc báo cáo lỗ hổng bảo mật.

## Theo dõi các bản phát hành {#subscribe-to-releases}

### Ngày phát hành {#release-cadence}

Sử dụng Git tag để xác định thời điểm phát hành. [Package registry](../getting-started/package-registry.md) ghi lại thời điểm nhập cho các gói lưu trữ đã được di chuyển. Hãy kiểm tra chính xác phiên bản gói và tính toàn vẹn khi so sánh các bản phát hành.

GitHub cung cấp [kho lưu trữ bản phát hành](https://github.com/omnitron-dev/omni/releases) và [nguồn cấp Atom](https://github.com/omnitron-dev/omni/releases.atom). Để kiểm tra độc lập một gói, hãy chạy `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Tài liệu tham khảo liên quan {#see-also}

Tìm một gói theo vai trò của nó trong [danh mục gói](../reference/packages.md), hoặc kiểm tra một ký hiệu công khai trong [danh mục API](../reference/api-index.mdx).
