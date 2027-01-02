---
sidebar_position: 3
id: "vi/community/changelog"
slug: "/vi/docs/community/changelog"
title: "Ghi chú phát hành"
description: "Những thay đổi đã phát hành trong Omnitron, nơi tìm mã nguồn tương ứng và cách lập kế hoạch nâng cấp."
locale: "vi"
canonicalId: "community/changelog"
canonicalSha256: "35f820b20447d842"
---

# Ghi chú phát hành {#release-notes}

[Chỉ mục API](../reference/api-index.mdx) bao gồm 35 gói trong
[Omnitron 0.4.47](https://github.com/omnitron-dev/omni/tree/v0.4.47).
Trang này nêu bật các thay đổi ảnh hưởng đến việc thiết lập, mã ứng dụng và vận hành.
Để xem mọi bản phát hành, hãy xem [nhật ký thay đổi đầy đủ](https://github.com/omnitron-dev/omni/blob/v0.4.47/CHANGELOG.md).

## Những thay đổi đã phát hành trong 0.4.47 {#where-to-find-release-notes}

| Khu vực | Nội dung cần kiểm tra |
| --- | --- |
| Rút lại tác vụ lưu trữ chưa nhận, khôi phục commit đã xác nhận và cô lập quá trình bàn giao | [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) trên `@omnitron-dev/omnitron/storage-batch` bổ sung `declineReady` (chuyển đổi nguyên tử các tác vụ `'ready'` chưa được nhận sang `'withdrawn'` và xác nhận quyết toán `declined-ready`) và `recoverCommitted` (quyết toán một lần duy nhất sau khi chủ sở hữu bị cô lập mất quyền bất ngờ dưới một quyền thực thi mới hơn nghiêm ngặt). `runStorageBatch` / `bindStorageJob` xác minh `jobVersion`, `withdrawalDigest` và `outstandingTopology` đã lưu bền vững thông qua `storageStatus` trước khi thực thi, và daemon rút cạn các khóa giữ lưu trữ chưa quyết toán (`StorageAdmission.assertDrained()`) trước khi bàn giao hoặc khởi động lại. |
| Bổ sung quét tiền tố S3 có giới hạn, xóa phiên bản một lần thử và xác minh tuyến | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) bổ sung [`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory) (kiểm kê `ListObjectsV2` có giới hạn, không dùng bộ nhớ đệm, thất bại khi gặp trang chưa hoàn chỉnh hoặc lỗi thứ tự), [`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion) (`S3DeleteVersionOutcomeUnknownError` khi xóa chưa được xác nhận; không bao giờ quay về xóa chỉ theo khóa), và siết chặt kiểm tra khóa/phương thức/đường dẫn/máy chủ đích đã ghim trên `PUT`, `HEAD` và `GET` một lần thử. |
| Chuẩn bị và chuyển giao dịch vụ trình quản lý người dùng Linux trong một lượt đánh giá Fleet | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) bổ sung các thao tác `user-operator`, `user-pair-prepare`, `user-pair-import` và `user-pair` (được hỗ trợ bởi các RPC quản trị `OmnitronNodes` và `stack maintenance --user-hold`), trong khi [`xec host-operator --user-pair` và `xec update deploy`](../omnitron/cluster.md) điều phối việc chuẩn bị backend `kind: 'user'` và bàn giao trình quản lý người dùng thường trú trong một lượt đánh giá triển khai (`verifyManagedBoot`), cùng với `fleet rollout system-transition observe-external` và `xec update supersede-deploy` để đối chiếu các bản cài đặt được chấp nhận độc lập. |
| Tái sử dụng runtime cục bộ đã xác minh, bản dựng gia tăng và kho lưu trữ SDK dùng chung | Các thay đổi chỉ liên quan đến controller giữ nguyên các khóa build Turbo không liên quan (`OMNITRON_DEV_BUILD_ENV` cho phép danh sách biến môi trường build bổ sung), `xec update local-auto` tái sử dụng các kế hoạch `--dry-run` đã xác minh, `copyRuntimeTree` chồng lấp các bản sao gói độc lập và giữ nguyên tệp nhị phân Node 22, [ảnh khôi phục SDK](../omnitron/releases.md#local-sdk-development-and-registry-deployments) truyền phát `node_modules` `>= 8 MiB` dưới dạng kho lưu trữ định dạng 1 có lập chỉ mục với xác minh kho lưu trữ dùng chung giữa các trình đọc, và các bản dựng gốc trên GitHub tải xuống theo phạm vi có giới hạn (`xec update fetch --baseline-catalog`). |
| Tăng cường bảo vệ tiêu điểm/phân trang/xác nhận trong Prism và đối chiếu triển khai trên Console | [Prism](../frontend/prism/components.md) bọc `Select`/`TextField` và `Field.Select` để đặt lại tiêu điểm menu khi mở lại nhanh mà không gắn kết lại, giữ nguyên tiêu điểm hàng theo khóa qua các lần làm mới `AdminDataTable`, ẩn bộ chọn kích thước trang khi cố định (`usePageSizeOptions`), và bảo vệ `ConfirmDialog` đồng bộ chống gửi/đóng trùng lặp. [Console](../omnitron/console.md) ghi lại các dấu hiệu gửi theo từng tab để chặn các lượt triển khai/rollout trùng lặp, thăm dò các lần khởi chạy chưa được xác nhận mà không gửi lại lệnh khởi động, báo cáo `preflightSelectionRevision`, và giữ các trang Pipelines trước đó có thể truy cập được khi tải thất bại. |

## Những thay đổi đã phát hành trong 0.4.46 {#release-0-4-46}

| Khu vực | Nội dung cần kiểm tra |
| --- | --- |
| Lưu bền vững phê duyệt lưu trữ có giới hạn và đối chiếu tác vụ bị gián đoạn | [`openStorageJournal` và `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) trên `@omnitron-dev/omnitron/storage-batch` cho phép các bộ lập lịch đáng tin cậy lưu bền vững các phê duyệt có giới hạn được niêm phong bằng HMAC (mặc định `1024` mục, hạn mức `25.75 MiB`, `StorageJournalFullError`), đặt trước dung lượng dùng chung với `observedSettlement: true` và quyết toán mới sau khi ghi (`settleStorage({ ticket, outcome, snapshot })`), xác minh chủ sở hữu hiện tại trước khi quyết toán, bảo toàn điều kiện đủ để quyết toán nếu quyền truy cập hết hạn ở lần đọc biên nhận cuối cùng, và khôi phục công việc bị gián đoạn theo ID nghiệp vụ (`reconcile`). Yêu cầu thư mục POSIX riêng tư `0700` và chế độ phòng vệ `node:sqlite` (mức cơ sở đã kiểm thử: Node.js `24.13.0`, [tính tương thích](../reference/compatibility.md)). |
| Bảo vệ vùng dự trữ máy chủ ảo trong quá trình nạp chỉ số và giới hạn thu thập Prometheus | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) kiểm tra các gốc lưu trữ `vm` và `backing` và trừ đi các phần đặt trước chưa quyết toán trước khi mở giao dịch ghi chỉ số PostgreSQL (bảo toàn thêm một vùng dự trữ `1/16` trong khi cơ chế lưu giữ vẫn tiếp tục chạy), điều chỉnh nhịp độ lưu trữ với cơ chế trễ `3×`/`2×` (`60 s` khi chịu áp lực, `5 s` cho các lần thu thập `/metrics` đồng thời có dư địa dồi dào), báo cáo `sampledOut` rõ ràng trong [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) mà không cảnh báo, và loại trừ các đồng hồ đo thu thập exporter khỏi `getLatest()` / `getSnapshot()`. [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) bổ sung `IMetricsStorage.archiveObservation?`, `MetricsStorageStatus.sampledOut?`, thời gian chờ thử lại tự động xả có giới hạn tới `flushInterval`, và `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`. |
| Ghim đích S3 và thực thi biên nhận ghi/xóa rõ ràng trong `titan-storage` | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) bổ sung `S3Destination`, `S3Adapter.createVerified` và `assertDestination` để ghim bucket, nguồn gốc HTTP/HTTPS tường minh, vùng và chế độ định địa chỉ trước mọi yêu cầu và lần thử lại; bổ sung [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads) (`S3PutOutcomeUnknownError` khi gặp lỗi mơ hồ sau khi gửi đi, `S3PutAcknowledgementError` khi thiếu hoặc trống ETag); và thực thi hạch toán khóa 1-đối-1 nghiêm ngặt theo từng lô trong [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts). |
| Tách biệt lần đọc ban đầu, làm mới và trang trống trong `AdminDataTable` của Prism | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) bổ sung các thuộc tính tùy chọn `refreshing`, `loadingLabel`, `refreshingLabel`, `paginationLabels.emptyPage` và `paginationLabels.previousPage`: giữ các trang đang chờ ở trạng thái trung lập bằng cách ẩn tổng số sớm, giữ các hàng đã xác nhận ở chế độ chỉ đọc với `inert` cùng chặn portal ở pha capture trong khi làm mới (vẫn giữ `Tab`/`Escape`), yêu cầu bên gọi xóa các hàng và chuyển sang `loading` khi thay đổi truy vấn hoặc phạm vi, và giữ điều hướng `Previous page` quay lại trên các trang sau bị trống. |
| Xác minh commit người tiêu dùng SHA-1/SHA-256 và giữ lại bản vá khôi phục Prism cho lần chuyển đổi đầu tiên | [Quá trình chuyển đổi SDK và `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) xác minh đầy đủ ID đối tượng Git của người tiêu dùng ở cả SHA-1 (40 hex) và SHA-256 (64 hex) trong khi giữ commit của framework ở SHA-1; lần chuyển đổi registry theo phạm vi đầu tiên chưa có biên nhận SDK trước đó có thể giữ lại một bản vá `@omnitron-dev/prism` đã commit chính xác để khôi phục (`plan.before.rollbackPatch` và [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts) trên `@omnitron-dev/omnitron/source-layout`), và các mục gói lockfile chỉ có tính toàn vẹn được mô hình hóa tường minh. |

## Những gì đã phát hành trong 0.4.45 {#release-0-4-45}

| Lĩnh vực | Nội dung cần kiểm tra |
| --- | --- |
| Tăng cường kiểm soát cấp phát lưu trữ cục bộ, probe gốc và khôi phục Docker | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) và [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) kiểm soát mức tăng trưởng đồng thời của đĩa và MinIO bằng cơ chế giữ chỗ bền vững trên controller; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) kiểm tra các volume đã mount theo yêu cầu; các probe Docker gốc (`probe-unverified`) cùng **Check space** / **Not ready** trong Console xác minh kiểm tra sức khỏe cho container mới tạo; cơ chế khôi phục lỗi Docker exit-255 cục bộ và [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) giúp khôi phục các gateway checkout. |
| Bổ sung chính sách dung lượng cụm, giữ vị trí triển khai Fleet và nâng cấp quy trình trên Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) và [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) tính toán ngân sách replica và tạm dừng cập nhật cuốn chiếu trước khi vượt qua dung lượng dự phòng. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) quản lý các lệnh giữ vị trí theo đúng endpoint (`OmnitronFleet`: 9 phương thức). [Console](../omnitron/console.md) bổ sung nhóm bảng điều khiển **By project** có thể thu gọn, liên kết `?tab=` có thể đánh dấu trang trong Settings và Backups, trình đọc lịch sử chỉ số dùng chung, **Replica capacity**, **Remove registration**, tính năng **Releases → Prune** theo phạm vi kèm digest duyệt trước, và tách biệt bản nháp Studio theo từng cuộc hội thoại. |
| Thống nhất triển khai không cần giám sát, nâng cấp trực tiếp Linux và chứng thực lại SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) và `xec update host-auto` điều phối việc thay thế trực tiếp hệ thống Linux nguội A→C (bao gồm systemd 249 và khôi phục `observe-prepare`/`observe` thông qua `service system-preview` và `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) và `sdk status --explain` xác nhận các lần khởi chạy bảo toàn và chỉnh sửa `staticCheckoutFiles` trên biên nhận APFS-UUID. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) xác thực các quá trình migration bản phát hành cục bộ đã chuẩn bị sẵn, còn `--add-application` / `--return-expansion` cho phép mở rộng một ứng dụng đơn lẻ có thể hoàn tác. |
| Siết chặt chuyển đổi dự phòng, thời hạn, luồng, chỉ số, lưu trữ và PM trên Titan | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) hiện chỉ thử một lần theo mặc định và yêu cầu `hints.idempotent: true` cho từng lệnh gọi để chuyển đổi dự phòng; bổ sung `setBackendDraining`, `hints.signal` và `getBackendCallFailure`. Các tầng truyền tải HTTP áp dụng thời hạn `min(requestTimeout, hints.timeout)` với `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) bổ sung token đọc ES256 giới hạn theo phương thức, [`PreparedWork`](../titan/application/shutdown.md) kiểm soát `activation: 'after-ready'`, và [`checkResponseCompatibility`](../titan/validation/contracts.md) kiểm tra thứ tự triển khai. [`titan-metrics`](../titan/modules/metrics.mdx) bổ sung `maxSeries` có giới hạn (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, ngân sách nhãn tiền bộ đệm và siết chặt quyền cấp trên `MetricsRpcService`; [`titan-storage`](../titan/modules/storage.md) sửa lỗi lan truyền ngoại lệ trong `S3Adapter.exists()` đồng thời bổ sung `AbortSignal` và `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) triển khai `heartbeat.maxMissed` và bàn giao tiến trình khởi tạo chưa được xác nhận; [`titan-notifications`](../titan/modules/notifications.mdx) bổ sung `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) đóng kết nối Redis độc lập thuộc quyền sở hữu của module khi hủy. |
| Xác nhận đăng ký Netron, phiên bản đọc và tăng cường bảo vệ cho Prism/Lumen | [`netron-react`](../frontend/netron/react.md) bổ sung `QueryRead` (`lastReadRevision`, `isReadConfirmed`), các observer `useQuery` bị vô hiệu hóa thụ động không cần `queryFn`, và `useSubscription` qua WebSocket gốc có xác nhận (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) bổ sung cơ chế rút tải backend theo tên, `HttpRefusalError`, đóng khung `WebSocketPeer` theo vị trí và gia cố bầu chọn leader đa tab (bàn giao `pagehide`/`freeze`, heartbeat, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) giới hạn thử lại HTTP mặc định cho các phương thức an toàn (`GET`/`HEAD`/`OPTIONS`) và từ chối phản hồi JSON không thể đọc, xuất lại `EmptyConfig`/`DashboardBlockLabels` từ `/blocks`, bổ sung `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, `Tabs.compactBelow` đáp ứng linh hoạt, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` và `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) xác thực các neo tìm kiếm và hiển thị thông báo các chương bị thiếu bản dịch (`resolveSearchSelection`). |

## Những gì đã phát hành trong 0.4.44 {#release-0-4-44}

- **0.4.44** đã giới thiệu cơ chế giữ chỗ theo lô cho lưu trữ cục bộ có giới hạn (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, thử lại HTTP trên Prism chỉ dành cho các phương thức an toàn, đăng ký WebSocket gốc có xác nhận và phiên bản `QueryRead`. **0.4.45** đã hoàn thiện luồng triển khai trực tiếp Linux A→C, chuẩn bị migration bản phát hành cục bộ (`infra migrate --release --ledger`), biên nhận SDK theo UUID phân vùng APFS trên macOS, phân nhóm **By project** và công cụ chẩn đoán **Check space** / **Not ready** trong Console, đồng thời nâng cấp các phiên bản ghim của workspace lên pnpm `12.31.0`, Xec `^0.13.11` và Kysera `0.10.8`.

## Những gì đã phát hành trong 0.4.43 {#release-0-4-43}

| Lĩnh vực | Nội dung cần kiểm tra |
| --- | --- |
| Tăng cường kiểm tra sức khỏe JSON-RPC của Docker và thông tin xác thực probe | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) bổ sung các tùy chọn tự chọn `boundedProbe`, `requireResult`, `probeNetrcFile` và `probeNetrcAuth` (`'basic' \| 'digest'`), kết hợp cùng [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) báo cáo `startedAt` và `healthCheck` (`{ completedAt, exitCode }`) được lọc theo phiên bản hiện tại của container. |
| Giới hạn cổng phát hành, song song hóa lưu giữ SDK và truy vết đường cơ sở registry | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) đặt thời hạn cho từng cổng (`1..1440` phút, mặc định `120` phút) gắn với Git và được kiểm tra lại trước mỗi cổng. Cơ chế lưu giữ SDK sao chép và băm song song với thông báo tiến độ mỗi 2 giây, [`sdk status --stack`](../omnitron/cli.md#development-sdk) xác minh chuỗi cập nhật `local-sync` đã được chấp nhận (`registrySdk`), và [bàn giao backend](../omnitron/backend-handoff.md#replace-the-backend) xác minh cả artifact ứng viên lẫn artifact hoàn tác cùng các điểm kiểm tra `prepareBinding` của guardian. |
| Kết hợp công cụ Lumen MCP và hủy các tác vụ tô sáng/quét đã cũ | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) gắn các công cụ và tài nguyên của Lumen vào một `McpServer` thuộc sở hữu ứng dụng với giới hạn 128 phần tử trên mỗi công cụ và hoàn tác nguyên tử khi có xung đột. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) chấp nhận `{ signal }`, `CodeBlock` hủy các thao tác tô sáng đã lỗi thời và thu gọn phần đuôi chưa được định dạng, `DocumentCode` làm mới tăng dần, và [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) hủy các lệnh quét SQL đã bị hủy tại ranh giới trang. |
| Siết chặt các cam kết về cache, sức khỏe, cơ sở dữ liệu, bộ lập lịch và sự kiện trên Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) gộp các lượt kiểm tra được lưu trong cache chạy đồng thời theo từng thế hệ và cô lập các probe driver DB/Redis bị bỏ dở. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) rào chắn các giao dịch lồng nhau/ngoại lai và giới hạn việc thử lại khi hoàn tất giao dịch PostgreSQL chỉ cho các mã `40001`/`40P01` trực tiếp. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) bổ sung `context.preventRetry()`, `observerTimeout` và `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) bổ sung `getL2TagStats()`, ghi tràn chỉ vào L1 tại ngưỡng 50.000 cặp thẻ, `IL2CacheAdapter.expiresAt`, ghi ngược tuần tự với thời hạn tuyệt đối và rào chắn decorator. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) chụp nhanh các listener đã xác nhận sau các interceptor `before` và xác minh phiên bản `@omnitron-dev/eventemitter` khớp nhau. |
| Cô lập các lượt đọc nhạy cảm trên trình duyệt và gia cố tầng truyền tải Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (và `useNetronSensitiveQuery` trong `@omnitron-dev/prism/netron`) xóa dữ liệu riêng tư một cách đồng bộ khi xảy ra `pagehide`, tab bị ẩn hoặc tùy chọn mất tiêu điểm cửa sổ, đồng thời tách biệt khỏi quá trình SSR dehydration. [`RetryManager`](../frontend/netron/errors.md#retry-classification) mặc định hiện yêu cầu `idempotent: true` đối với HTTP `429`, thử lại xác thực HTTP yêu cầu `preRpc401` hoặc `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) áp dụng mức sàn `Retry-After`, và [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) chỉ tải lười (lazy-load) đúng tầng truyền tải đã cấu hình. |
| Thu gọn bundle route của Prism và cải thiện khả năng tiếp cận | Prism bổ sung chín subpath chuyên biệt bao gồm [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) cố định hướng LTR, [`/update-monitor`](../frontend/prism/components.md#update-notices) trung lập với máy chủ và [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) và [`/components/emoji`](../frontend/prism/components.md#content); bổ sung [`ComparisonScale`](../frontend/prism/components.md#table) và [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); đồng thời tải lười MapLibre, PMTiles và các trường `DateRangePicker` theo nhu cầu. |

## Những gì đã phát hành trong 0.4.42 {#release-0-4-42}

- Lumen áp dụng các kiểu được kết xuất phía máy chủ trước khi các thành phần dùng chung khởi tạo bộ nhớ đệm của chúng. Các ví dụ tương tác vẫn được tải theo nhu cầu.
- Netron React và Prism có thể chia sẻ các lượt đọc đồng thời trong một phạm vi truy cập tường minh. Titan báo cáo bộ đếm tiếp nhận và quan sát các cửa sổ thử lại.
- Quản trị viên có thể đặt lại riêng rẽ chỉ số và nhật ký vận hành trong CLI hoặc Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Xem xét thay đổi gateway cục bộ sau khi khởi động nguội mà không cần khởi chạy ứng dụng. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Những gì đã phát hành trong 0.4.41 {#release-0-4-41}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Diễn tập migration PostgreSQL bổ sung với bên sở hữu dữ liệu độc lập | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) và `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) xác minh các bản phát hành hiện hành, bản ứng viên và bản quay lui tương thích đối với một bên sở hữu dữ liệu PostgreSQL chuyên biệt (`OmnitronPreservedDataOwner`) với cơ chế cô lập writer, kiểm tra phân vùng theo tháng và biên nhận khôi phục bền vững. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) chuẩn bị bản quay lui handler cùng SDK và `reviewRegistryCliRelease` xác minh các chương trình migration registry trong lịch sử. |
| Chạy tác vụ PostgreSQL trực tuyến giữa các migration đã commit | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) bổ sung các callback `afterMigration` và `afterMigrationPrefix` dùng chung một session advisory lock, `MigrationSqlClient` được mượn, `db` Kysely được mượn và `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` áp dụng một tiền tố bao gồm cả đích. |
| Cộng tác trên tài liệu trực tiếp và quy trình xét duyệt có cấu trúc | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) mở rộng `LumenService` lên 38 phương thức RPC qua 14 migration (`lumen_001`–`lumen_014`): chỉnh sửa theo vùng với con trỏ có thể tiếp tục lại, lịch sử phiên bản và khôi phục, thảo luận neo theo vị trí và lượt nhắc tên, đề xuất chỉnh sửa, luồng xét duyệt có điều kiện theo tuyến/giai đoạn/túc số/nhắc nhở/chuyển cấp/cân bằng lại, luồng tổng quan và phân tích xét duyệt, xác nhận đã đọc trong hộp thư cá nhân và đồng bộ vùng chọn qua Redis nhiều thực thể (`createRedisLiveEditBus`). [Không gian làm việc nghiên cứu của Prism](../frontend/prism/research.md) bổ sung `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, công thức/bảng TipTap trực quan và `useKnowledgeNavigation`. |
| Ánh xạ vùng chọn DOM về mã nguồn Markdown và theo dõi các chứng minh toán học thay thế | `@omnitron-dev/lumen-ast` bổ sung `projectTextRange` để ánh xạ chính xác từ mã nguồn sang văn bản theo chuẩn UTF-16 ([Soạn thảo](../lumen/authoring.md#programmatic-ast-and-ui)), và `@omnitron-dev/lumen` bổ sung các ấn phẩm toán học `CorpusGraph` cùng tính toán lại hỗ trợ đa chứng minh ([Tổng quan Lumen](../lumen/overview.md#mathematical-publications)). |
| Xóa bộ nhớ đệm cũ khi thu hồi quyền truy cập | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) xóa cả các mục truy vấn thông thường lẫn truy vấn vô hạn và `keepPreviousData` khi nhận phản hồi 401/403 cuối cùng, đồng thời hủy các tác vụ đọc đang chờ khi gọi `setError`; `@omnitron-dev/netron-browser/middleware` (và `@omnitron-dev/prism/netron`) export `errorStatus` bên cạnh `isAuthError`. |
| Phân loại cảnh báo, luồng, container, trace và bảng điều khiển trong [Console](../omnitron/console.md) | Hộp thư thông báo hợp nhất cho cảnh báo và luồng (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` và `ReviewDialog` của Prism), cơ chế bảo vệ phiên bản lạc quan trên quy tắc cảnh báo (`expectedRevision`), ràng buộc `expectedContainerId` cho các hành động với container, điều hướng từ Logs sang Traces, tìm kiếm dự án và pipeline, hết hạn trạng thái sẵn sàng cũ và chỉnh sửa bảng điều khiển bằng bàn phím. |

## Những gì đã phát hành trong 0.4.40 {#release-0-4-40}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Xem xét bản sao lưu và phạm vi không gian làm việc trong [Console](../omnitron/console.md#backups) | Thanh bên và bảng lệnh nhóm các tác vụ của controller và dự án thành năm phần. Trang **Sao lưu** mới (`/backups`) hiển thị phạm vi bao phủ, bản ghi lưu trữ có thể tìm kiếm và biên nhận thao tác. Việc chỉnh sửa đích SSH của một node sẽ xóa thông tin xác thực trước đó và yêu cầu chọn lại một cách tường minh. |
| Tải lại một module Lua của gateway cục bộ | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) rà soát một thay đổi `lua/*.lua` giữa hai commit Git đối chiếu với các tệp đang được gắn trực tiếp và xác minh các worker OpenResty thay thế trong khi vẫn giữ nguyên container. |
| Khôi phục một lượt tải lên trực tiếp lên gateway bị từ chối | Bên nhận ghi các bản lưu trữ đến dưới tài khoản dịch vụ đã đăng ký (`0600`) và xác thực danh tính tệp trước khi phát hành. [Chuẩn bị gateway](../omnitron/releases.md#prepare-gateway) hỗ trợ một lần thử lại chỉ dành cho tài nguyên tĩnh đã được rà soát sau khi bị từ chối. |
| Tiếp tục quá trình bàn giao backend bị gián đoạn | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) kiểm tra ở chế độ chỉ đọc một lần kích hoạt bị gián đoạn. Các bản cài đặt cấp người dùng được quản lý trên macOS xác minh cơ chế giám sát đã được gỡ tải và hỗ trợ [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) sau khi nguồn đã khôi phục thoát. |
| Giới hạn thời gian tắt máy nhẹ nhàng trong [Titan](../titan/application/shutdown.md#appstop-options) | Lệnh gọi trực tiếp `app.stop({ timeout })` dùng chung một mốc thời gian đơn điệu xuyên suốt quá trình rút kết nối, các hook, tác vụ tắt máy, giải phóng tài nguyên, dừng Netron và các trình xử lý dọn dẹp. |
| Giữ tiêu điểm và thao tác cuộn nhất quán trong giao diện người dùng | [`MobileSidenav` của Prism](../frontend/prism/layouts.md#behaviour) đóng ngăn kéo và giải phóng bẫy tiêu điểm cũng như khóa cuộn khi giao diện desktop tiếp quản. [Đồ thị tri thức](../frontend/prism/components.md#knowledgegraph) gắn nhãn cho hộp thoại mở rộng theo tiêu đề của nó và trả tiêu điểm về nút Mở rộng. [Các tab của Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) giữ các bảng đang có tiêu điểm ở trạng thái hoạt động trong quá trình hydration và trì hoãn việc thu gọn bảng trong khi con trỏ đang nhấn. |

## Những gì đã phát hành trong 0.4.39 {#release-0-4-39}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Commit một [lô sự kiện Titan](../titan/modules/events.mdx#transactions) | Lệnh commit giờ đây chờ từng xác nhận và dừng lại khi gặp lỗi. Chỉ sử dụng mỗi lô một lần và đối soát lại các tác động trước đó. |
| Giữ lại công việc chưa lưu | [Thông báo cập nhật của Prism](../frontend/prism/components.md#update-notices) tách biệt một bản dựng mới với một lỗi tải tài nguyên thất bại. [Console](../omnitron/console.md#publishing-console-updates) cung cấp tùy chọn tải lại trong khi vẫn giữ nguyên các trình soạn thảo. |
| Chẩn đoán một lần khởi động lại | Sử dụng [thế hệ khởi chạy](../omnitron/console.md#which-launch) khi đọc trạng thái sẵn sàng. Lịch sử nhật ký có thể kéo dài qua nhiều lần khởi động lại. Việc từ chối quyền truy cập sẽ xóa các ảnh chụp nhanh bị ảnh hưởng. |
| Cải thiện lần hiển thị đầu tiên | [Bố cục của Lumen](../lumen/this-site.md#client-asset-url) có thể tải trước một phông chữ có dấu vân tay và dùng chung các URL CSS giống hệt nhau. Prism định vị trang đang hoạt động trên thanh bên trước khi kích hoạt. |
| Rà soát một nhánh mới hơn | [Ghim cả hai phiên bản mã nguồn](../omnitron/releases.md#published-source) cho một lần cập nhật duy nhất. Bản checkout đã đăng ký vẫn được giữ nguyên tại chỗ. |
| Xác minh bằng chứng hạ tầng trước đó | [Kiểm tra điểm gắn](../omnitron/backend-handoff.md#historical-mounts) có thể xác thực một biên nhận lịch sử hoàn chỉnh bằng cùng một phép quan sát Docker. Cơ chế phân phối gốc phân bổ ngân sách cho cả việc xác thực bản lưu trữ lẫn giải nén. |

## Những gì đã phát hành trong 0.4.38 {#release-0-4-38}

| Tác vụ | Thay đổi |
| --- | --- |
| Cài đặt các gói | Máy trạm và CI có thể [tải gói mà không cần đăng nhập](../getting-started/package-registry.md). Việc xuất bản vẫn yêu cầu trình xuất bản được quản lý. |
| Xác nhận việc phân phối sự kiện cục bộ | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) cho phép bên phát chờ các listener tức thì trước khi đánh dấu một mục outbox là đã phân phối. Bên tiêu thụ vẫn cần xử lý các bản trùng lặp. |
| Cập nhật một gateway | Một [thay đổi gateway](../omnitron/releases.md#prepare-gateway) đã được rà soát có thể chuẩn bị một module Lua OpenResty hiện có trên các máy chủ tương thích. Quá trình rà soát bao gồm các worker đang chạy, cả hai cây thư mục và bản phát hành quay lui. |
| Đánh giá một lần khởi chạy thất bại | Đường dẫn triển khai được giữ lại kiểm tra kết quả thăm dò HTTP mới. Việc nhìn thấy cùng một lỗi đã lưu đệm nhiều lần không thể cấp phép cho một lần quay lui. |
| Khôi phục quá trình xuất bản | Nếu chỉ thiếu bản phát hành trên GitHub, hãy [xác minh không gian làm việc phát hành gốc](./contributing.md#browser-approval-for-a-package-batch) trước khi sửa chữa nó. |

## Các thay đổi gần đây theo tác vụ {#recent-changes}

- **0.4.37** đặt việc bảo toàn hạ tầng làm mặc định cho các bản cập nhật stack
  Xec. Các gateway trực tiếp hiện có có thể chuẩn bị các tài nguyên tĩnh mới trước khi
  chuyển đổi. Hãy kiểm tra [quy trình tiếp nhận phát hành](../omnitron/releases.md) trước.
- **0.4.35–0.4.36** bổ sung quy trình chuyển đổi SDK registry đã được rà soát và
  chuẩn bị ảnh chụp nhanh quay lui trong khi các ứng dụng vẫn tiếp tục chạy.
- **0.4.32** bổ sung tính năng sao chép mã nguồn có thể truy cập bằng bàn phím trong
  Lumen. Netron React bổ sung tính năng xóa truy vấn và xóa bộ nhớ đệm cho các chế độ xem đang gắn.

## Những gì đã phát hành trong 0.4.17 {#release-0-4-17}

| Lĩnh vực | Những gì thay đổi cho bạn |
| --- | --- |
| Khôi phục quyền truy cập | Chủ sở hữu cài đặt có thể đăng ký passkey và giữ các mã dùng một lần ngoại tuyến. Một ứng dụng đã ghép nối sau đó có thể thay thế mật khẩu của chủ sở hữu và thu hồi các phiên trước đó. [Khôi phục chủ sở hữu](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK dự án | Một bản phát hành có thể yêu cầu các bản lưu trữ SDK được commit cùng với ứng dụng. Sau khi phát triển cục bộ, hãy khôi phục bản phân phối đó bằng `omnitron sdk vendored` và xác minh các tệp đã cài đặt bằng `omnitron sdk status`. [Lựa chọn SDK](../omnitron/releases.md) |
| Lưu trữ đối tượng | Thao tác sao chép S3 giữ nguyên các khóa chứa ký tự Unicode, khoảng trắng và chuỗi thoát phần trăm theo nghĩa đen. [Thao tác lưu trữ](../titan/modules/storage.md#operations) |

## Những gì đã phát hành trong 0.4.16 {#release-0-4-16}

| Lĩnh vực | Những gì thay đổi cho bạn |
| --- | --- |
| Triển khai từ xa | Khi kết nối bị ngắt, controller có thể sử dụng kết quả khởi động của node nhận và các tệp đã kiểm tra để thử lại. Một lần khởi động một phần sẽ báo cáo các ứng dụng đã trực tuyến. [Khôi phục triển khai](../omnitron/releases.md) |
| Tài liệu | Lumen giữ nguyên tiêu đề bảng và căn lề cột trên cả HTML, Markdown và PDF. Chú thích mã nguồn vẫn dễ đọc ở cả hai giao diện sáng và tối. Đường dẫn điều hướng (breadcrumbs) tuân theo giao diện đang hoạt động ngay từ trang được kết xuất đầu tiên. [Lumen](../lumen/architecture.md) |
| Ứng dụng React | Prism giữ nguyên trạng thái thành phần con khi danh sách provider được dựng lại. Netron cô lập các phiên bộ nhớ mặc định theo từng client và tuân thủ bộ nhớ trình duyệt được chỉ định tường minh trong client React và provider xác thực của nó. [Netron cho React](../frontend/netron/multi-backend.md) |
| Thông báo | Việc đóng Rotif trong quá trình khởi động sẽ giải phóng các bên xuất bản đang chờ. Các đăng ký đa tiến trình giữ nguyên đầy đủ các mẫu kênh. [Thông báo Titan](../titan/modules/notifications.mdx) |

## Những gì đã phát hành trong 0.4.15 {#release-0-4-15}

| Nếu bạn muốn… | Bắt đầu tại đây |
| --- | --- |
| Làm việc với nhiều agent trong một dự án | Tạo một phòng, chọn người dẫn dắt và kết nối các adapter cục bộ. Các thành viên có thể chia sẻ ghi chú và nhận nhiệm vụ. [Agent Studio](../omnitron/studio.md#team-room) |
| Tự động hóa một thao tác | Vẽ một luồng, xem trước một sự kiện mẫu và rà soát phiên bản kế tiếp của nó trước khi kích hoạt. Một controller đã đăng ký khác có thể nhận bản nháp chưa kích hoạt để tự rà soát. [Luồng sự kiện](../omnitron/flows.md) |
| Tìm hiểu lý do một node phát sinh cảnh báo lưu trữ | Kiểm tra các quan sát RAID và NVMe của node Linux đang báo cáo trong Console. [Tình trạng lưu trữ máy chủ](../omnitron/diagnostics.md#host-storage-health) |
| Xây dựng một trang tài liệu | Lumen nhường luồng giữa các trang trong quá trình kết xuất song song và có thể phục vụ một thế hệ đã xuất bản mà không cần tải trình kết xuất của nó. [Kết xuất kho tài liệu lớn](../lumen/architecture.md#rendering-a-large-corpus) |

Bản phát hành cũng bao gồm các bản cập nhật controller, cơ chế lưu giữ bản phát hành, Netron React và Prism. Để xem danh sách đầy đủ và các bản phát hành trước đó, hãy đọc [nhật ký thay đổi của kho lưu trữ](https://github.com/omnitron-dev/omni/blob/v0.4.47/CHANGELOG.md).

## Đối chiếu bản cài đặt với mã nguồn {#versioning-policy}

1. Kiểm tra package đã cài đặt bằng lệnh `npm ls @omnitron-dev/titan`, hoặc thay bằng package mà ứng dụng của bạn đang sử dụng.
2. Mở Git tag tương ứng. Các file manifest trong đó khai báo những runtime được hỗ trợ và dải phiên bản peer dependency.
3. Đối với các thay đổi được mô tả là **main**, hãy kiểm tra commit được nêu tên trước khi phụ thuộc vào chúng. **Design proposal** xác định một đặc tả có các phần việc vẫn cần được triển khai.

### Cách các phiên bản package đồng bộ với nhau {#per-package-versioning}

Quy trình phát hành Xec sẽ chuyển các ghi chú **Unreleased** đã soạn vào phần có đánh số phiên bản khi chuẩn bị phát hành. Repository sử dụng một phiên bản phát hành duy nhất cho toàn bộ tập package được công bố. Các dự án độc lập như Xec và Kysera có lịch sử phát hành riêng. [Quy trình phát hành](./contributing.md#release-process)

### Khả năng tương thích trước phiên bản 1.0 {#pre-10-exception}

Một bản phát hành minor trước phiên bản 1.0 có thể làm thay đổi các public contract. Hãy kiểm tra đồng thời cả client và server khi nâng cấp các service được triển khai độc lập.

## Lập kế hoạch nâng cấp {#upgrade-guides}

Hãy đọc các mục changelog ở giữa, cố định dependency graph của bạn và chạy thử các luồng mà dự án đang sử dụng. Việc cập nhật runtime cũng đòi hỏi một bản build ứng dụng tương thích và một phương án khôi phục đã được kiểm thử. [Khả năng tương thích](../reference/compatibility.md) · [Cập nhật runtime](../omnitron/cli.md#local-runtime-updates)

### Xác định các thay đổi phá vỡ tương thích {#breaking-change-communication}

Hãy so sánh hai bản changelog gắn tag, các khai báo công khai và ghi chú chuyển đổi cho những luồng mà ứng dụng của bạn sử dụng. Các [hướng dẫn chuyển đổi](../titan/migrations/index.md) mô tả cụ thể từng bước chuyển tiếp và chỉ rõ các thiết kế đang được đề xuất.

### Kiểm tra phạm vi hỗ trợ {#support-windows}

Để biết yêu cầu về runtime, hãy tham khảo [Khả năng tương thích](../reference/compatibility.md). [Chính sách bảo mật](./security.md#supported-versions) xác định các nhánh phát hành được hỗ trợ cho việc báo cáo lỗ hổng.

## Theo dõi các bản phát hành {#subscribe-to-releases}

### Ngày công bố {#release-cadence}

Sử dụng Git tag để xác định ngày của một bản phát hành. [Package registry](../getting-started/package-registry.md) ghi lại thời điểm import cho các bản lưu trữ đã được di chuyển. Hãy kiểm tra chính xác phiên bản và tính toàn vẹn (integrity) của package khi so sánh các bản phát hành.

GitHub cung cấp [kho lưu trữ bản phát hành](https://github.com/omnitron-dev/omni/releases) và [nguồn cấp Atom](https://github.com/omnitron-dev/omni/releases.atom). Để kiểm tra độc lập một package, hãy chạy `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Tài liệu tham khảo liên quan {#see-also}

Tìm một package theo vai trò của nó trong [danh mục package](../reference/packages.md), hoặc kiểm tra một symbol công khai trong [danh mục API](../reference/api-index.mdx).
