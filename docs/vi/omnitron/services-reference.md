---
sidebar_position: 6
id: "vi/omnitron/services-reference"
slug: "/vi/docs/omnitron/services-reference"
title: "Tài liệu tham khảo dịch vụ"
description: "Mọi dịch vụ RPC được daemon cung cấp — tên, phương thức và vai trò."
locale: "vi"
canonicalId: "omnitron/services-reference"
canonicalSha256: "fed6ccf779dcd643"
---

# Tài liệu tham khảo dịch vụ {#services-reference}

Tra cứu ID dịch vụ và số lượng phương thức công khai cho [mã nguồn được lập chỉ mục](../reference/api-index.mdx) bên dưới. Vai trò, giới hạn truyền tải và các module được bật sẽ quyết định những lời gọi nào mà client có thể thực hiện. Quản trị viên cục bộ và peer đã đăng ký sử dụng các dịch vụ khác nhau để xem xét quá trình chuyển giao luồng. [Xác thực daemon](./daemon.md#auth-flow)

Kiểm tra lại trang này từ thư mục gốc của kho lưu trữ website, thay thế đường dẫn mẫu
bằng bản checkout mã nguồn Omni bạn đã lấy riêng:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Lệnh kiểm tra đọc từng lớp dịch vụ và các phương thức `@Public` riêng của nó từ daemon cũng như dịch vụ kiểm tra sức khỏe Titan được import, sau đó so sánh với bảng bên dưới. Xem
[hướng dẫn checkout mã nguồn](../community/contributing.md#work-on-the-documentation).

## Mục lục nhanh {#quick-index}

| Tệp | ID dịch vụ (Netron) | Số phương thức | Cổng kiểm soát vai trò (tiêu biểu) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | đọc control-plane (trạng thái); quản trị viên Unix cục bộ (địa chỉ điều khiển và xuất bản Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (quyền hiệu lực) + admin (tài khoản) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (đọc + biên nhận đã đọc của chính mình) + operator (thay đổi dữ liệu) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | hỗn hợp (5 allowAnonymous; 2 yêu cầu xác thực) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (đọc) + admin (thay đổi dữ liệu) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (lịch sử) + operator (triển khai/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, stats) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer đọc thông tin, operator quản lý kiểm kê & tạm giữ phân bổ (`drainNode`/`resumeNode`), admin giải phóng node ngoại tuyến |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator xem trước đồ thị và gửi đề xuất room. Quản trị viên quản lý kích hoạt, phân phối và biên nhận đã đọc. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Quản trị viên chuẩn bị, mời, thu hồi, phân phối và kiểm tra biên nhận của controller nhận. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Danh tính dịch vụ đã đăng ký và xét duyệt truyền tải cho quá trình thăm dò và biên nhận của peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 28 | Viewer xem kiểm kê & quan sát lưu trữ, operator điều khiển container, kiểm soát xét duyệt & từ chối lưu trữ ở control-plane, các hành động máy chủ và gateway bị hạn chế |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer cho truy vấn nhật ký và thống kê, `service_role` cho `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 57 | Viewer xem kiểm kê, operator thực hiện thao tác bundle, admin sửa chữa, diễn tập, chuyển đổi trạng thái hệ thống, xác thực lại quá trình chuẩn bị và cập nhật cặp user-manager trên Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Mỗi thao tác kiểm tra danh tính đã đăng ký, chữ ký hoặc bằng chứng riêng cho nghi thức khôi phục. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer đọc và xem xét dừng; operator quản lý vòng đời, xem xét khởi động và kiểm tra bản phát hành; quản trị viên quản lý đăng ký, xem xét máy chủ/di trú/phân bổ, tải lại gateway cục bộ, chuẩn bị di trú bản phát hành, di trú PostgreSQL bổ sung đã được duyệt và giao thức bên nhận thông tin xác thực máy |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer xem kiểm kê, operator xem trước kiểm thử, nhật ký, build và chứng thực, admin cắt tỉa và ghi đè |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Quản trị viên instance qua Unix socket cục bộ riêng tư. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Hành động room của operator, công cụ theo lượt và các adapter kết nối cục bộ. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Đọc control-plane, sửa chữa bị hạn chế và các thao tác diễn tập chỉ dành cho máy |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (đọc); operator/admin (nạp dữ liệu) |

Khả năng tham gia cụm được cung cấp trên các controller, worker và daemon độc lập:

| Tệp | ID dịch vụ (Netron) | Số phương thức | Cổng kiểm soát vai trò |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | đọc có xác thực và hạ cấp quản trị viên |

Cùng với supervisor lõi:

| Tệp | ID dịch vụ | Số phương thức | Cổng kiểm soát vai trò |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | hỗn hợp — xem [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon cung cấp facade số liệu được bảo vệ theo vai trò và import dịch vụ kiểm tra sức khỏe Titan:

| Tệp | ID dịch vụ | Số phương thức | Cổng kiểm soát vai trò |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Đọc ở mức viewer/control-plane (bao gồm `getStorageStatus`); operator/control-plane `flush`; admin `cleanup` và `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | công khai `live` và `ready`, 5 phương thức chi tiết yêu cầu quyền đọc control-plane |

`OmnitronMetrics` yêu cầu phân quyền cho mọi phương thức. Dùng `omnitron doctor` để kiểm tra những phương thức chẩn đoán nào mà một daemon cụ thể đang mở cho kết nối chưa xác thực. Công cụ này báo cáo phạm vi phơi bày quan sát được dưới dạng `auth.anonymous-surface`.

## Quy ước đặt tên {#naming-convention}

Hầu hết các ID dịch vụ sử dụng dạng PascalCase `Omnitron<Subsystem>` không có hậu tố phiên bản. `Health@1.0.0` là ngoại lệ và sẽ không được đổi tên: ID này là dạng có phiên bản riêng của Netron, được khai báo bởi `@omnitron-dev/titan-health` cho mọi ứng dụng import module này, vì vậy omnitron không có quyền thay đổi nó. Hãy truy vấn kèm theo đầy đủ hậu tố.

## Danh sách mà `availableServices` trả về {#what-availableservices-lists}

Khi một lệnh `query_interface` thất bại, daemon sẽ ghi nhật ký các ID mà nó hiện có. Danh sách đó là một **tập hợp cha** (superset) của trang này: các ứng dụng được quản lý cũng đăng ký dịch vụ riêng của chúng vào cùng registry Netron. Một ứng dụng có thể đăng ký `TransformWorker` bên cạnh các dịch vụ của chính daemon. Việc một tên xuất hiện trong danh sách đó không chứng tỏ đó là dịch vụ của daemon, và việc nó vắng mặt trên trang này cũng không phải là thiếu sót.

Truy vấn các dịch vụ thông qua cơ chế interface chuẩn của Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Bên dưới, CLI và ứng dụng web thực hiện chính xác điều này. Các client interface có định kiểu cho các dịch vụ daemon được phát hành từ `@omnitron-dev/omnitron/dto/services` (bao gồm `IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`, `IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`, `IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`, `IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService` và các interface khác); các dịch vụ IPC nội bộ riêng tư của daemon/guardian trên các Unix socket cục bộ chuyên dụng (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`, `OmnitronPreservedDataOwner`) không được cung cấp trên bus công khai của daemon.

## Tóm tắt từng service {#per-service-summary}

Mỗi tiểu mục liệt kê các phương thức bạn có thể gọi trực tiếp. Để biết đầy đủ kiểu tham số và giá trị trả về, hãy tham khảo `src/services/<name>.rpc-service.ts` và các kiểu trong `src/shared/dto/` mà tệp đó import.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Quy tắc cảnh báo và gửi thông báo cho các ngưỡng do người vận hành định nghĩa (metric vượt quá giá trị, ứng dụng bị crash N lần, v.v.).

| Phương thức | Tác dụng |
| ------ | ------ |
| `getRules()` | Tất cả các quy tắc cảnh báo |
| `createRule(...)` | Định nghĩa một quy tắc mới |
| `updateRule({id, expectedRevision?, ...})` | Cập nhật một phần quy tắc (`expectedRevision` tùy chọn giúp ngăn chặn chỉnh sửa đồng thời) |
| `deleteRule({id, expectedRevision?})` | Xóa một quy tắc (`AlertRuleTarget` với `expectedRevision` tùy chọn) |
| `getEvents({ruleId?, status?, limit?})` | Các sự kiện cảnh báo đã kích hoạt |
| `acknowledgeAlert({alertId})` | Đánh dấu đã xác nhận (người xác nhận được lấy từ phiên đã xác thực) |
| `getActiveAlerts({limit?, inboxFor?})` | Các cảnh báo đang kích hoạt và chưa được xử lý (truyền `inboxFor` để chiếu trạng thái đã đọc theo từng người dùng) |
| `markNotificationsRead({inboxFor, ids})` | Lưu biên nhận đã đọc trong hộp thư cảnh báo theo từng người dùng (`viewer`+) |
| `getSummary()` | Số liệu tổng hợp (đang mở / đã xác nhận / đã giải quyết) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Xác thực người dùng, quản lý phiên và cấp phát JWT.

| Phương thức | Tác dụng |
| ------ | ------ |
| `signIn(credentials)` | Bắt đầu một phiên; trả về JWT + ID phiên |
| `validateToken({token})` | Xác minh JWT; trả về các claim |
| `validateSession({sessionId})` | Xác minh ID phiên |
| `refreshSession({sessionId})` | Gia hạn thời gian hết hạn của phiên |
| `signOut({sessionId})` | Hủy phiên |
| `getActiveSessions()` | Liệt kê các phiên đang hoạt động của chính người gọi |
| `changePassword({oldPassword, newPassword})` | Tự đổi mật khẩu |

`signIn`, `validateToken`, `validateSession`, `refreshSession` và `signOut` đều là `allowAnonymous` (ID phiên / token chính là thông tin xác thực). `getActiveSessions` và `changePassword` là `@Public({ auth: true })` — bất kỳ người gọi nào đã xác thực đều có thể gọi để thao tác trên danh tính của chính mình (không giới hạn quyền quản trị viên).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Sao lưu, khôi phục và lập lịch cho cơ sở dữ liệu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Sao lưu một lần cho một cơ sở dữ liệu |
| `createArtifactBackup({project, stack, kind, bucket?})` | Chụp lại `storage-objects` (chỉ định rõ bucket) hoặc `tor-keys` của một stack |
| `createAllBackups(...)` | Sao lưu mọi cơ sở dữ liệu đã đăng ký |
| `createFullBackup(...)` | Sao lưu toàn bộ bao gồm cả trạng thái ngoài cơ sở dữ liệu |
| `listBackups({database?})` | Liệt kê các bản sao lưu hiện có |
| `restoreBackup({backupId, operationId?})` | Khôi phục từ một bản sao lưu |
| `deleteBackup({backupId})` | Xóa một tệp sao lưu |
| `setSchedule({database, cron})` | Cấu hình sao lưu định kỳ |
| `getSchedule({database})` | Đọc lịch trình hiện tại |
| `listSchedules()` | Mọi lịch trình đã cấu hình |
| `getBackupStatus()` | Ngân sách truyền tải cơ sở dữ liệu hiệu lực, kết quả lịch trình, các lần chạy tiếp theo và phạm vi bao phủ stack |
| `removeSchedule({database})` | Xóa một lịch trình |
| `listOperations()` | Các biên nhận thao tác sao lưu và khôi phục đang chờ xử lý, bao gồm cả các bản sao lưu không xác định đã được xem xét |
| `getOperation({id})` | Đọc một biên nhận thao tác được lưu giữ, hoặc `null` nếu không tồn tại |
| `cancelOperation({id, revision})` | Yêu cầu hủy đúng phiên bản thao tác đã xem xét |
| `reconcileOperation({id, revision})` | Kiểm tra bằng chứng thực thi được lưu giữ sau khi mất quyền sở hữu backend; không bao giờ phát lại tác động |
| `acknowledgeUnknownBackup({id, revision, reason})` | Ghi nhận quyết định của quản trị viên cho phép thực hiện bản sao lưu mới trong khi vẫn giữ nguyên kết quả không xác định và hạn chế khôi phục; khả dụng từ phiên bản 0.4.13 |

Được điều khiển bởi các lệnh `omnitron backup`. Các thao tác đọc (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) yêu cầu quyền `viewer`; mọi thao tác thay đổi dữ liệu đều yêu cầu quyền `admin`.

Một ID thao tác xác định một lần thử; việc dùng lại ID đó sẽ không thực thi lại quá trình sao lưu hoặc khôi phục. Hãy đọc biên nhận mới nhất trước khi hủy hoặc đối soát: phiên bản đã thay đổi sẽ bị từ chối. Thao tác hủy có thể trả về `cancelling` hoặc `unknown` khi việc hoàn tất chưa được xác nhận, và không hoàn tác các lượt ghi cơ sở dữ liệu đã được áp dụng bởi quá trình khôi phục. Quá trình đối soát quan sát tài nguyên thực thi đã ghi nhận; nó không thể suy đoán thành công từ một tiến trình bị thiếu hoặc phát lại một thao tác chưa được xác nhận. Việc xem xét của quản trị viên ghi nhận tác nhân đã xác thực và đúng phiên bản; thao tác này không chứng nhận tệp lưu trữ hay dừng bộ thực thi. Xem [xem xét bản sao lưu không xác định](./cli.md#backup-unknown-review) để biết điều kiện tiếp nhận trực tuyến/ngoại tuyến và yêu cầu về runtime tương thích.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Truy cập tương thích tới các bản ghi thao tác theo từng ứng dụng kiểu cũ.

| Phương thức | Tác dụng |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Từ chối: hãy sử dụng quy trình triển khai release/stack |
| `rollback({app, deployedBy?})` | Từ chối trước khi thực hiện bất kỳ thay đổi nào; hãy chọn release trước đó thông qua quy trình stack |
| `getHistory({app?, limit?})` | Các bản ghi thao tác kiểu cũ được lưu giữ; các nhãn không phải là bằng chứng artifact |
| `listDeployableApps()` | Danh sách rỗng: không có bộ thực thi artifact theo từng ứng dụng nào được cài đặt |

Các nhãn chiến lược lịch sử được lưu giữ như các yêu cầu đã ghi nhận, không phải bằng chứng về một bản phát hành đã triển khai.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Khám phá các mục tiêu do Omnitron quản lý trên Docker và SSH.

| Phương thức | Tác dụng |
| ------ | ------ |
| `discoverContainers()` | Quét Docker cục bộ |
| `discoverNodes({hosts})` | Quét qua SSH đối với các máy chủ được chỉ định |
| `scanAll()` | Quét kết hợp |

Được sử dụng bởi `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Event bus liên tiến trình qua Netron. Webapp đăng ký tại đây để nhận các cập nhật giao diện trực tiếp.

| Phương thức | Tác dụng |
| ------ | ------ |
| `subscribe({channels, ...})` | Đăng ký một subscriber; trả về `subscriberId` |
| `unsubscribe()` | Hủy đăng ký thuộc quyền sở hữu của kết nối đang gọi |
| `getStats()` | Số lượng subscriber |

Cả ba phương thức đều cho phép `viewer`. Việc phát sự kiện diễn ra nội bộ trong daemon.

Các hằng số kênh định kiểu và payload sự kiện được export từ `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — bao gồm `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, cùng với các kiểu `DaemonEvent<T>` và `EventChannel`):

```typescript
import {
  APP_EVENTS,
  ALERT_EVENTS,
  DAEMON_EVENT_TASK,
  type DaemonEvent,
  type EventChannel,
} from '@omnitron-dev/omnitron/dto/events';

const channels: EventChannel[] = [
  APP_EVENTS.STARTED,
  APP_EVENTS.CRASHED,
  ALERT_EVENTS.FIRED,
];

function handleDaemonEvent(event: DaemonEvent) {
  if (event.channel === ALERT_EVENTS.FIRED) {
    console.warn(`[${DAEMON_EVENT_TASK}]`, event.data);
  }
}
```

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Các thao tác fleet xuyên node: đăng ký node, drain, thiết lập vai trò.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listNodes()` | Tất cả các node đã đăng ký |
| `getNode({nodeId})` | Kiểm tra một node |
| `getSummary()` | Sức khỏe / số liệu tổng hợp |
| `registerNode(registration)` | Thêm một node vào fleet |
| `removeNode({nodeId})` | Xóa node |
| `setRole({nodeId, role})` | Nâng cấp / hạ cấp vai trò của một node |
| `drainNode({nodeId})` | Đặt trạng thái tạm giữ phân bổ endpoint (`{ success, drainRevision }`); các tiến trình đang chạy vẫn tiếp tục hoạt động |
| `resumeNode({nodeId, drainRevision})` | Gỡ bỏ trạng thái tạm giữ phân bổ khi node có heartbeat mới (`<= 30s`) và khớp `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Gỡ bỏ trạng thái tạm giữ phân bổ trên một node ngoại tuyến và đánh dấu node đó là ngoại tuyến (`admin`) |

Các thao tác đọc (`listNodes`, `getNode`, `getSummary`) yêu cầu quyền `viewer`; cập nhật danh mục và tạm giữ phân bổ (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) yêu cầu quyền `operator`; `releaseOfflineNode` yêu cầu quyền `admin`. Bộ lập lịch ghi nhận trạng thái hoạt động cục bộ đối với bản đăng ký của chính nó.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Kiểm tra sức khỏe chủ động — chạy các lượt kiểm tra HTTP / TCP / DB theo yêu cầu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `checkApp({appName, port?})` | Kiểm tra một ứng dụng |
| `checkApps()` | Kiểm tra mọi ứng dụng |
| `checkInfrastructure()` | Kiểm tra Postgres / Redis / v.v. |
| `checkAll()` | Báo cáo sức khỏe toàn nền tảng |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Danh mục hạ tầng đã cấp phát, điều khiển container và ingress do máy chủ sở hữu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `getState()` | Toàn bộ trạng thái hạ tầng (container, biến môi trường, mạng) |
| `listContainers({owner?}?)` | Tất cả container được quản lý (tùy chọn lọc theo `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Host / cổng / thông tin xác thực đã phân giải cho một service logic |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Xem phần cuối nhật ký của một container |
| `startContainer({container, expectedContainerId?})` | Khởi động một container được quản lý (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Dừng một container được quản lý (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Xóa một container được quản lý (`ManagedContainerTarget`) |
| `reviewStack` | Kiểm tra hạ tầng của một stack hiện có để bảo toàn mà không đối soát lại nó |
| `provisionStack` / `inspectHostServices` | Đối soát hoặc kiểm tra hạ tầng trên máy chủ đang thực thi |
| `observeHostStartup` | Thăm dò các đơn vị máy chủ được chọn mà không đọc dòng lệnh, nhật ký hoặc thông tin xác thực |
| `selectGatewayModule` | Xác minh và chọn module Lua đã được xem xét trên một gateway được giữ lại trong phạm vi điểm dừng của bên nhận |
| `configureHostIngress` / `getHostIngress` | Cấu hình quyền sở hữu ingress hoặc đọc trạng thái đã cấu hình/đã quan sát |
| `checkHostIngress` / `validateHostIngress` | Kiểm tra thay đổi được đề xuất và xác thực các đầu vào công bố |
| `applyHostIngress` / `removeHostIngress` | Công bố hoặc gỡ bỏ ingress của một chủ sở hữu với các bước kiểm tra thế hệ |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Khôi phục chủ sở hữu hoặc đảo ngược một lần tiếp quản bằng thế hệ dự kiến |
| `recoverHostIngress` | Khôi phục một lần công bố ingress bị gián đoạn |
| `observeStorage` / `storageActivity` | Đọc biên độ lưu trữ cục bộ, giới hạn gắn kết (`readyDecline?`) và các lượt đặt trước lô lưu trữ đang hoạt động/tạm dừng (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `reserveStorage` / `submitStorage` / `settleStorage` | Kiểm tra, bảo vệ trước các lần từ chối chưa được phê duyệt, đặt trước, gửi và tất toán các phiếu lô lưu trữ có giới hạn của bộ điều khiển (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` chấp nhận các ID snapshot `declineId` và `headroom` tùy chọn (`StorageStatusRequest`) và báo cáo `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard` và `declineAfterMs`; `guardStorageDecline` ngăn một bộ điều khiển cũ chấp nhận lần ghi thứ hai sau một lần từ chối chưa được phê duyệt; hỗ trợ `observedSettlement: true`, ràng buộc `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), `settleStorage({ ticket, outcome, snapshot?, recovery? })` mới ngay sau khi ghi, và thu hồi chưa nhận thông qua `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Người dùng có quyền viewer có thể đọc danh mục và nhật ký. Việc khởi động, dừng và xóa container yêu cầu quyền operator hoặc administrator. Chi tiết kết nối, cấp phát hạ tầng, kiểm tra máy chủ và lựa chọn gateway cho phép operator, administrator và các máy đã xác thực. Cấu hình ingress, hoàn tác tiếp quản và khôi phục yêu cầu quyền `admin` hoặc `service_role`. Một thông tin xác thực dịch vụ chỉ cấp quyền cho các phương thức cho phép loại thông tin xác thực đó.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Tích hợp Kubernetes.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Liệt kê các pod |
| `getPod({name, namespace?})` | Lấy một pod |
| `deletePod({name, namespace?})` | Xóa pod |
| `getPodLogs({name, namespace?, tail?})` | Xem phần cuối log (tail logs) |
| `listDeployments({namespace?})` | Liệt kê các deployment |
| `scaleDeployment({name, replicas, namespace?})` | Điều chỉnh quy mô (scale) |
| `restartDeployment({name, namespace?})` | Khởi động lại tuần tự (rolling restart) |
| `listServices({namespace?})` | Liệt kê các service |
| `execInPod({pod, command, namespace?})` | Chạy lệnh trong pod |

Được điều khiển bởi `omnitron k8s ...`. Mọi phương thức đều yêu cầu quyền `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Truy vấn + truyền phát (streaming) log.

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc log |
| `getLogStats()` | Thống kê kích thước log + xoay vòng (rotation) theo từng ứng dụng |
| `getIngestionStats()` | Tổng số đã tiếp nhận / bị loại bỏ và độ sâu bộ đệm |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | `tail` mục gần nhất, từ cũ đến mới (mặc định 100) |
| `readLocalLaunchLogs({handles, ...})` | Phân trang các hàng cơ sở dữ liệu `logs` cục bộ tại nút nhận (`nodeId IS NULL`) cho các handle đã xác nhận và cửa sổ khởi chạy (`service_role`) |

`omnitron logs` gọi `queryLogs` hoặc `streamLogs`. Lưu ý rằng
bộ lọc toàn văn (full-text) là `search`, không phải `grep`, và `streamLogs` hoạt động theo cơ chế
thăm dò (poll) — nó trả về một trang kết thúc tại thời điểm hiện tại, chứ không giữ một
subscription mở liên tục.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Sử dụng `OmnitronNodes` để kiểm tra máy đã đăng ký, xem xét lịch sử tình trạng (health history) hoặc quản lý phần mềm trên máy đó. Xem [Phân phối và khôi phục Linux](./cluster.md#linux-system-delivery) để biết thứ tự các thao tác.

| Nhóm phương thức | Các phương thức |
| --------------- | ------- |
| Kiểm kê | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kiểm tra | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Lịch sử | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Khác | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon từ xa | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh và telemetry | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Sửa chữa lịch sử (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Thao tác bundle | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Diễn tập gửi cảnh báo](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Khôi phục giai đoạn thụ động | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Phân phối và kích hoạt hệ thống | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Cập nhật cặp user-manager (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Nâng cấp | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Triển khai backend được quản lý | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (cung cấp `preflightSelectionRevision` trên `KernelRolloutTarget`) |

Bao gồm cơ chế thanh thời gian hoạt động (uptime-bar) mà ứng dụng web sử dụng để vẽ
các thanh trạng thái sẵn sàng màu xanh lá/vàng/đỏ.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Tự động hóa Xec và shell, được dùng chung bởi Console, CLI và MCP cục bộ. Từ Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` và các ID lần chạy (run ID) ổn định do bên gọi tạo đều dùng chung một hợp đồng thực thi bền vững (durable execution contract). Tất cả các phương thức đều yêu cầu quyền `admin`; phiên của người dùng được xác thực lại tại ranh giới dịch vụ. Các thao tác thay đổi trạng thái (mutation) phải ghi lại ý định kiểm toán (audit intent) trước khi có hiệu lực.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createPipeline(definition)` | Định nghĩa một pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Thay thế có điều kiện định nghĩa đã xem xét, giữ nguyên ID và lịch sử chạy của nó |
| `getPipeline({id, workspace?})` | Đọc một pipeline, phiên bản (revision) và khả năng cập nhật có điều kiện của nó |
| `listPipelines(query?)` | Liệt kê các định nghĩa đã đăng ký (tùy chọn truy vấn phân trang/lọc) |
| `listWorkspace({project, stack?, limit?})` | Trả về các định nghĩa và tóm tắt lịch sử chạy cho workspace đã chọn. Các định nghĩa sử dụng đích (target) hiện tại của chúng và các lần chạy sử dụng các đích được ghi nhận tại thời điểm tiếp nhận (admission). |
| `deletePipeline({id})` | Xóa một pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Lưu bền vững một yêu cầu ổn định mà không thực thi nó |
| `startRun({runId, expectedDigest, params?})` | Nhận xử lý yêu cầu đã xem xét một lần, hoặc khôi phục biên nhận hiện có của nó |
| `resumeRun({runId, expectedDigest, params?})` | Tiếp tục từ điểm kiểm tra (checkpoint) đã xem xét, bảo toàn công việc đã hoàn thành và chặn các tác động chưa chắc chắn |
| `reconcileRun({runId})` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối lại, giữ nguyên trạng thái hội tụ đích hoặc kết quả chưa xác định |
| `executePipeline({runId, id, expectedRevision, params?})` | Chuẩn bị và bắt đầu thông qua cùng một hợp đồng run-ID ổn định |
| `cancelRun({runId})` | Yêu cầu hủy và chờ quá trình thực thi thuộc quyền sở hữu, trả về `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | Một lần chạy kèm đầu ra giới hạn theo từng bước, `remoteOutcome?: 'completed' \| 'unconfirmed'` và thông tin chẩn đoán |
| `listRuns({pipelineId?, limit?})` | Tóm tắt lịch sử có giới hạn; loại trừ đầu ra của bước và các tham số |
| `inspectPhysicalRestore({project, stack, ...})` | Kiểm tra một đợt diễn tập khôi phục PostgreSQL vật lý và bằng chứng được ghi nhận của nó |

Xem [Tự động hóa Xec](./automation.md) để biết các giới hạn thực thi, xem xét phiên bản, hủy bỏ và khôi phục lỗi. Một bước `kind: "release"` mang theo một `PipelineReleaseTarget`: dự án, stack, ứng dụng đã đăng ký, danh tính artifact tạo ra và entry đã biên dịch tương đối theo package. Chủ thể cư trú (resident owner) đã xác minh sẽ cung cấp tệp thực thi. Các bản ghi `PipelineReleaseExecution` theo từng lần thử giữ bằng chứng cài đặt và chủ thể quan sát được tách biệt khỏi định nghĩa đã lưu. Xem [các bước phát hành được ghim](./automation.md#execute-a-pinned-release). Một tiến trình con (child process) không phải là sandbox cho mã agent không đáng tin cậy.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` chỉ dành cho admin: phương thức này thu thập các khai báo bootstrap trong các tiến trình con có giới hạn và lưu lại snapshot thành công gần nhất. Nó trả về `refreshed` và `failures` theo từng ứng dụng, đồng thời giữ lại metadata trước đó nếu thất bại. Các thao tác cho viewer như `getTopology` và `getTopologyWorkspace` báo cáo nguồn khai báo, thời điểm thu thập và cảnh báo độ bao phủ mà không import mã bootstrap. Xem [độ bao phủ khai báo](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` là một thao tác tường minh dành cho viewer. Nó so sánh mã băm archive và số byte được lưu giữ với danh mục bản phát hành, báo cáo các entry point đã cài đặt bị sửa đổi cùng metadata build của framework, và không bao giờ tạo biên nhận khởi chạy. Phiên bản phía node của nó, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, chấp nhận các khóa inventory chủ sở hữu chuẩn tắc và cho phép cả người đọc lẫn danh tính dịch vụ cluster đã xác thực truy cập. Cả hai đều chỉ đọc, có giới hạn và không nằm trong luồng polling trạng thái. Xem [bằng chứng phát hành](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` là một thao tác dành cho viewer. Nó trả về các kiểm tra điều kiện tiên quyết có dấu thời gian, các thay đổi dự kiến và phạm vi chưa được xác minh một cách tường minh mà không cấp phát tài nguyên hay import bootstrap của ứng dụng. Các tên cấu hình đã import phân giải về cùng phạm vi runtime như Start; báo cáo giữ nguyên tên project và stack công khai. Các tác vụ đọc đồng thời sẽ dùng chung một phiên kiểm tra đang chạy. Xem [mức độ sẵn sàng trước khi khởi chạy](./console.md#stacks).

Registry của project và stack cung cấp các kiểm tra phát hành, thao tác tài khoản, quyền sở hữu hạ tầng và biên nhận vòng đời theo từng node.

| Nhóm phương thức | Phương thức |
| ---------------- | ----------- |
| Project | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Ứng dụng và topology của project | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace mục tiêu | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventory của stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Vòng đời | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Quyền sở hữu hạ tầng | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Cấu hình host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Tài khoản stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Dừng và tiếp tục trên node nhận | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Định tuyến và bàn giao trên node nhận | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Phân bổ vị trí (Placement) | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Chuẩn bị phát hành | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Di trú và khôi phục | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Triển khai | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` và `migrateRelease` (chỉ dành cho admin) rà soát và chạy các bản di trú phát hành cục bộ đã chuẩn bị trên các binding PostgreSQL được giữ lại cùng sổ cái theo từng chương trình (bị từ chối bởi `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (chỉ dành cho admin) gắn các bộ đếm lượt thử dùng một lần trên controller để phân phối phát hành có thể tiếp tục lại, `checkRelease`/`deployReviewedRelease` chấp nhận `applicationChange` (`{ add }` hoặc `{ returnOf }`) dưới `infrastructure: 'preserve'`, và `stackMaintenance` hỗ trợ thêm các hành động bảo trì cặp người dùng đã rà soát `'review' | 'hold' | 'verify' | 'release'` với `userHold` (trả về `UserMaintenanceReceipt` và `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
chỉ dành cho admin. Khi không có `review`, phương thức này xem trước thao tác tải lại gateway từ working-tree cục bộ
cho một thay đổi `lua/*.lua` duy nhất giữa hai commit Git 40 ký tự phân biệt
đối chiếu với bản checkout được mount và container được giữ lại (`operation: 'reload'` hoặc
`'adopt'`). Khi truyền `retainedStop` (UUID v4 chữ thường của thao tác dừng
`--keep-infrastructure` đã hoàn tất hiện tại trên một stack cục bộ đang bị vô hiệu hóa), phương thức sẽ rà soát
gateway checkout nguội mà không khởi chạy ứng dụng (`savedStart: null`,
`launch: 'separate-review-required'`). Việc truyền mã băm `review` SHA-256 dài 64 ký tự được trả về
sẽ áp dụng chính xác chuyển đổi đó và ghi nhận audit
`project.infrastructure.reload-gateway` (bao gồm `retainedStop` nếu có)
mà không ghi lại đường dẫn cục bộ, nội dung tệp hay quan sát từ worker.

`reviewGatewayPreparation` và `retryPublishedApplications` (cả hai đều chỉ dành cho admin)
điều phối quá trình khôi phục đã qua rà soát sau khi một lượt tải lên gateway trực tiếp bị từ chối.
`reviewGatewayPreparation` xác minh cả hai cây ứng dụng đã cài đặt, bộ chọn trực tiếp,
thế hệ đang phục vụ và bằng chứng từ chối dưới một host lease, trả về
`{ gatewayReview }`. Truyền `gatewayReview` vào `retryPublishedApplications`
sẽ thực hiện một lần thử lại chỉ dành cho phần tĩnh mà không cài đặt lại ứng dụng, không thay đổi
bộ chọn và không tải lại gateway.

`updateProject({ name, path })` thay đổi vị trí đã đăng ký nhưng vẫn giữ nguyên
tên project, lịch sử đăng ký, thiết lập các stack đang bật và namespace của workspace.
Tên cơ sở (basename) của thư mục không phải là yêu cầu đổi tên. Hãy dừng các stack đang chạy hoặc đang khởi động trước khi
di chuyển project sang một thư mục phát hành khác. Cấu hình được tải lại từ
đường dẫn mới trong lần khởi chạy tiếp theo. Đường dẫn bị từ chối sẽ giữ nguyên thông tin đăng ký như cũ.
Hãy sử dụng một thư mục phát hành bất biến khi cập nhật; nếu dùng symlink `current` có thể thay đổi,
định nghĩa tiến trình và danh tính gói đã cài đặt có thể không khớp nhau.

Vai trò: mọi thao tác đọc (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) yêu cầu quyền
`viewer`; `startStack`, `stopStack` và `resumeInstalledStack` yêu cầu quyền `operator`; CRUD project
(`addProject`, `updateProject`, `removeProject`) và CRUD stack
(`createStack`, `deleteStack`) yêu cầu quyền `admin`. Các thao tác thay đổi mục tiêu (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) cũng yêu cầu quyền `admin`. Chúng lưu giữ ý định mục tiêu,
chứ không phải cấu hình triển khai có thể thực thi. Xem [hợp đồng workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` và
`stopStack({ project, stack, review?, keepInfrastructure? })` dùng chung một chế độ
boolean nghiêm ngặt. Nếu bỏ qua hoặc đặt là `false`, các container của stack sẽ bị xóa sau khi ứng dụng
dừng; nếu là `true`, các container và quyền sở hữu của chúng được giữ lại. Chuỗi, số và `null`
đều không hợp lệ. Chế độ này là một phần của mã băm rà soát, kế hoạch node và giấy phép cluster
đã ký; việc chuyển đổi nó sẽ làm bản rà soát mất hiệu lực. Một biên nhận giữ lại đã xác nhận sẽ ghi nhận
`keepInfrastructure: true`, `keptContainers` và một danh sách `removedContainers` rỗng.
Trường công khai `stopOperation.keepInfrastructure` mang chế độ đã chọn xuyên suốt các lần tải lại
trang và backend. Việc giữ lại hạ tầng bảo toàn lựa chọn phát hành nhưng vô hiệu hóa khả năng
tự động khởi chạy ứng dụng, giống như một lần dừng hoàn toàn. Nó không bổ sung đường dẫn thực thi chỉ dành cho quản trị viên hay cấp quyền thay đổi dữ liệu cho viewer.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD secret được mã hóa.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `get({key})` | Giải mã và đọc một secret |
| `set({key, value})` | Mã hóa và lưu trữ |
| `delete({key})` | Xóa |
| `list()` | Liệt kê các khóa (ẩn giá trị) |
| `generate({key, bytes?, encoding?})` | Tạo và lưu trữ một secret ngẫu nhiên mà không trả về bản rõ |
| `copy({from, to})` | Sao chép một secret giữa các khóa trong vault mà không làm lộ bản rõ |

Luôn được kiểm soát bởi vai trò `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Đồng bộ hóa trạng thái liên daemon (giữa dịch vụ với dịch vụ, được sử dụng ở
chế độ cluster).

| Phương thức | Tác dụng |
| ----------- | -------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Kéo dữ liệu đồng bộ đang chờ xử lý |
| `issueAlertDrill()` | Đưa một sự cố thử nghiệm có đánh dấu vào hàng đợi trên worker cho controller đã xác thực |
| `inspectAlertDrill(ticket)` | Đọc bằng chứng từ worker cho ticket ban đầu. Cả hai phương thức diễn tập đều yêu cầu `service_role`. |
| `ackDrained({ids, receipt?})` | Xác nhận những gì bên gọi đã tiếp nhận bền vững |
| `getSyncStatus()` | Trạng thái đồng bộ hiện tại |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Đọc một trang giới hạn các số liệu lịch sử được giữ lại; yêu cầu admin hoặc danh tính dịch vụ |
| `acknowledgeReconciliation({proofs})` | Tất toán bằng chứng được giữ lại đối chiếu với các bằng chứng cơ sở dữ liệu gắn với payload (chỉ dành cho danh tính dịch vụ) |

`drainBuffer` và `readUnverifiedMetrics` chấp nhận quản trị viên và các máy đã xác thực. Chỉ `service_role` mới có thể xác nhận một lô đã rút hoặc tất toán bằng chứng lịch sử. Quản trị viên kiểm tra và sửa chữa bản ghi thông qua `OmnitronNodes.reconcileNodeMetrics` trên controller. Kiểm tra là chế độ mặc định. Truyền `restore: true` để sửa chữa. Controller gắn từng lô với kết nối node đã xác thực của nó. Tất cả các vai trò đọc trên Console và máy đã xác thực đều có thể gọi `getSyncStatus`.

Quá trình nhân bản (replication) ở môi trường production sử dụng kết nối mesh đã xác thực của master để kéo
các lô `drainBuffer` từ từng slave. Master tiếp nạp một lô trước khi gọi
`ackDrained`; các mục đang chờ vẫn sẵn sàng để thử lại cho đến khi được xác nhận.
Các mục bị từ chối vẫn ở trạng thái chờ. Các mục bị loại bỏ vĩnh viễn được ghi
log lỗi và xác nhận một cách tường minh.

Hãy kiểm tra các mục đang chờ, lần xác nhận gần nhất,
khả năng kết nối đến node và log mesh khi chẩn đoán quá trình nhân bản.
Một kết quả đọc không khả dụng đồng nghĩa với trạng thái chưa xác định, chứ không phải hàng đợi tồn đọng rỗng.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventory của host.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `getSnapshot({ fresh?, section? }?)` | CPU, bộ nhớ, các điểm mount, giao diện mạng ngoài, container và daemon đang chạy của host. Một lượt đọc mới sẽ chờ một lần thu thập dùng chung khi snapshot trong cache đã cũ; truyền `{ fresh: true, section: 'disks' }` để lấy một `DiskSnapshot` gọn nhẹ. |

Ứng dụng web sử dụng phương thức này cho thẻ thông tin host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Phương thức | Vai trò | Tác dụng |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Thống kê relay cho các trình đọc được ủy quyền và các nút ngang hàng máy trên master |
| `previewReset({ scope })` | `admin` | Xem trước kích thước bảng bị ảnh hưởng (`TelemetryResetPreview`) và cấp một UUID kiểm duyệt dùng một lần có hiệu lực trong 2 phút |
| `resetHistory({ scope, review })` | `admin` | Xác minh bản kiểm duyệt đã ràng buộc, cắt ngắn (truncate) các bảng đã chọn và ghi nhận biên nhận kiểm toán `telemetry.reset` trong một giao dịch duy nhất (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Tra cứu `TelemetryResetResult` đã ghi nhận (hoặc `null`) sau khi mất phản hồi xác nhận |

Các worker sử dụng giao thức `OmnitronSync` đã xác thực để sao chép log và
metric; một controller sẽ xác nhận dữ liệu đã được ghi nhận (xem
[bằng chứng sao chép](./cluster.md)).

Các thao tác đặt lại yêu cầu một controller PostgreSQL đã bật lưu trữ kiểm toán
(các worker/slave và daemon chỉ dùng SQLite sẽ từ chối chúng). Mỗi bản kiểm duyệt được ràng buộc với
`userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) của bên gọi và
danh tính cơ sở dữ liệu/bảng (`oid` và `pg_relation_filenode`), hết hạn sau 120
giây và được tiêu thụ trước khi quá trình thực thi cơ sở dữ liệu bắt đầu.

Các DTO dùng chung và hàm kiểm tra kiểu tại thời gian chạy (runtime type guard) được xuất từ
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` và `isTelemetryResetResult`.
Xem [`omnitron telemetry reset`](./cli.md#telemetry-reset) và
[Đặt lại lịch sử telemetry](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Các controller, worker và daemon độc lập báo cáo trạng thái tham gia của mình. Một controller đã ghi danh sẽ báo cáo thêm hợp đồng thuê (lease) PostgreSQL của nó.

| Phương thức | Tác dụng |
| --- | --- |
| `getClusterState()` | Thẩm quyền, lý do, epoch bền vững, độ mới của lease, leader được quan sát và số lượng nút ngang hàng |
| `stepDown()` | Tự hạ cấp cục bộ và giải phóng epoch của controller này |
| `isLeader()` | Liệu nút này có đang nắm giữ một lease mới đã được xác nhận hay không |

Tất cả các thao tác đọc đều yêu cầu vai trò viewer/operator/admin hoặc danh tính dịch vụ control-plane.
Thao tác nhường quyền (step-down) yêu cầu quản trị viên. Các phương thức
bỏ phiếu và heartbeat ẩn danh trước đây đã bị loại bỏ. Một quan sát về lease
không phải là cơ chế chặn (fence) cho các tác động từ xa; xem [điều phối cụm](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Thu thập và truy vấn dấu vết phân tán (distributed trace).

| Phương thức | Tác dụng |
| ------ | ------ |
| `ingestSpan(span)` | Đẩy một span đơn lẻ |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Lấy một trace |
| `queryTraces(filter)` | Lọc theo dịch vụ / thao tác / thời lượng / thẻ (tags) / khoảng thời gian |
| `getServiceMap()` | Cấu trúc liên kết cuộc gọi dịch vụ được suy xuất |

## Tóm tắt vai trò xác thực {#auth-role-recap}

| Vai trò     | Thành viên                         | Quyền hạn tiêu biểu |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Kiểm tra chỉ đọc |
| `operator`  | `operator`, `admin`                | Vòng đời + mở rộng quy mô |
| `admin`     | Chỉ `admin`                        | Thực thi tùy ý, tự động hóa, SSH, tắt máy, bí mật (secrets), thay đổi vai trò |
| ẩn danh     | bất kỳ ai có quyền truy cập socket | `ping` và các điểm cuối đăng nhập/phiên công khai |

Các phương thức trên cùng một dịch vụ có thể có vai trò khác nhau:
- `OmnitronAuth.signIn` là ẩn danh;
  `OmnitronAuth.getActiveSessions` yêu cầu bất kỳ bên gọi nào đã xác thực
  (`@Public({ auth: true })`), thao tác trên danh tính riêng của bên gọi
  — không giới hạn chỉ cho admin.
- `OmnitronProject.listProjects` là viewer;
  `OmnitronProject.startStack` là operator; `OmnitronProject.deleteStack`
  là admin.

## Truy vấn dịch vụ từ mã nguồn của bạn {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IOmnitronDeployService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

const deploy = await peer.queryInterface<IOmnitronDeployService>('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

Đoạn mã tương tự cũng hoạt động với một daemon từ xa bằng cách thay đổi URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` cũng xuất các hàm hỗ trợ
control-plane dùng chung bao gồm `isLostRpcAcknowledgement` (phân biệt
mất gói truyền tải mơ hồ với từ chối RPC đã xác nhận), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` và
`projectStarterOptions`.

### Khai báo khởi động chỉ xử lý yêu cầu — `defineRequestOnly` {#define-request-only}

Khi một tạo phẩm khởi động đã niêm phong (sealed bootstrap artifact) phải chấp nhận các yêu cầu trên một độ lệch cổng (port offset) đã dịch chuyển
trong khi trì hoãn các tác vụ nền có tác dụng phụ cho đến khi được xác minh rõ ràng,
hãy xuất định nghĩa của nó bằng `defineRequestOnly(input, spec)` từ
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Nó
lọc bỏ các mô-đun chỉ chạy nền không có cổng lắng nghe hoặc cấu trúc liên kết lộ ra ngoài,
áp dụng `spec.portOffset` và niêm phong các hook vòng đời để các trình đọc siêu dữ liệu và
chủ sở hữu tiến trình thông thường không thể vô tình khởi chạy các worker bị trì hoãn.

## Các mẫu phản thiết kế {#anti-patterns}

- **Gọi các phương thức làm thay đổi trạng thái qua mặt phẳng TCP công khai mà không có
  RBAC.** Các phương thức cấp operator làm thay đổi trạng thái ứng dụng — chỉ lộ ra
  sau cơ chế xác thực phù hợp.
- **Các cuộc gọi chạy lâu trên RPC.** Một số phương thức (triển khai, khôi phục
  sao lưu) có thể chạy trong nhiều phút — hãy ưu tiên mô hình fire-and-forget
  (khởi chạy tác vụ; thăm dò trạng thái) thay vì giữ kết nối RPC kéo dài.
- **Gửi telemetry chưa xác thực tới daemon.** Các worker được quản lý giữ lại các mục sao chép trong hộp thư đi (outbox) của chúng. Hãy theo dõi việc phân phối thông qua nút đã đăng ký và các biên nhận lưu trữ bền vững của nó.
- **Coi `OmnitronSync` là một API công khai.** Đây là cơ chế nội bộ giữa daemon với
  daemon. Hình dạng của nó có thể thay đổi giữa các bản phát hành mà không cần
  thông báo trước.

## Dịch vụ phát hành và kiểm toán {#release-and-audit-services}

`OmnitronRelease` cung cấp `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` và
`deployments`. Các operator có thể sử dụng `previewTests` để kiểm tra danh sách kiểm thử được chọn tại
bản sửa đổi dự án được yêu cầu trước khi bắt đầu bản dựng; cả `projectCommit` và
`testBase` đều chấp nhận các Git OID dạng chữ thường đầy đủ SHA-1 40 ký tự hoặc SHA-256 64 ký tự
và phải dùng chung một định dạng đối tượng. `prune` (chỉ dành cho admin) chấp nhận một
phạm vi `project` tùy chọn, bảo vệ các lựa chọn stack đang hoạt động (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, và bằng chứng worker hoặc
consumer) cùng với lịch sử kiểm toán, từ chối `apply: true` kiểu cũ và yêu cầu
mã băm `review` hệ thập lục phân 64 ký tự do bản xem trước trả về trước khi xóa các tạo phẩm.
Trong kho lưu trữ phát hành riêng tư mặc định của controller (khi `OMNITRON_RELEASES_DIR` chưa
được thiết lập và không có bản dựng nào đang chạy hoặc trong hàng đợi), các lần triển khai ứng dụng đã xác nhận cũng sẽ
tự động loại bỏ các tệp lưu trữ ứng dụng lỗi thời không còn được tham chiếu trong khi vẫn giữ lại
các đích khôi phục (rollback target), đường dẫn cổng `statics/`, danh tính manifest và nhật ký chuẩn bị
(ghi lại các mục kiểm toán `release.retention.archived` hoặc `release.retention.deferred`).
Quá trình thực thi bản dựng và trạng thái tạo phẩm tách biệt với lịch sử
triển khai. Xem [Phát hành và xác minh](./releases.md) để biết quy trình làm việc.

`OmnitronAudit` cung cấp `available` và `list`, cả hai đều giới hạn cho quản trị viên.
Hãy kiểm tra tính khả dụng trước khi diễn giải một kết quả trống là bằng chứng cho thấy không có
thao tác nào diễn ra. Dấu vết kiểm toán ghi lại ai đã yêu cầu các thay đổi trên control-plane
và kết quả của chúng.

## Quản trị Console và SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Xem [Truy cập Console](./access.md) để biết về giao dịch, kiểm toán và thu hồi quyền.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Xem [Không gian làm việc SSH](./terminal.md) để biết về quyền sở hữu, xác minh máy chủ và I/O nhị phân có giới hạn. Cả hai dịch vụ đều được đăng ký trên master; chúng không phải là API quản lý người dùng ứng dụng.

## Các phương thức dịch vụ daemon bổ sung {#additional-daemon-service-methods}

| Dịch vụ | Phương thức công khai |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Dịch vụ không gian làm việc tệp {#file-workspace-services}

| Tệp | ID dịch vụ | Số phương thức | Yêu cầu vai trò |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | danh tính dịch vụ mesh đã xác thực |

`OmnitronFiles` là API quản trị viên chỉ có trên master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Mỗi cuộc gọi đều xác thực lại thẩm quyền của con người; các thao tác thay đổi và đọc nội dung đều yêu cầu mục đích kiểm toán (audit intent).

`OmnitronFileNode` chạy trên mỗi nút và cung cấp `invoke` (giao thức tệp định kiểu v1 để truy cập hệ điều hành, phân vùng tạm riêng tư và biên nhận ghi bền vững) và `confirmArchiveRetirement` (thông báo phía nhận chỉ dành cho slave nhằm xác minh các kho lưu trữ truyền tải đã bị loại bỏ sau khi thăng cấp bản phát hành được xác nhận) dành riêng cho các nút ngang hàng dịch vụ control-plane đã xác thực (`service_role`). Nó không phải là một proxy RPC cho trình duyệt hay ứng dụng. Xem [Không gian làm việc tệp](./files.md).


Các thao tác dừng, tiếp tục, định tuyến và bàn giao phía bên nhận trong `OmnitronProject` chỉ chấp nhận thông tin xác thực máy đã được xác thực.
`stopStack` và `resumeInstalledStack` điều phối chúng thay mặt cho một operator.
Các nút xác minh quyền sở hữu và điều kiện tiếp nhận trước khi áp dụng tác động. Các biên nhận bền vững của chúng
sẽ sẵn sàng cho controller truy xuất sau khi xảy ra gián đoạn truyền tải.

`OmnitronProject` cũng điều phối các quá trình di trú PostgreSQL bổ sung đã qua kiểm duyệt (reviewed additive PostgreSQL migrations)
thông qua sáu phương thức (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), ủy thác việc cô lập bên ghi (writer fencing)
và lưu trữ bền vững kết quả cho dịch vụ Unix-socket cục bộ độc lập của bên nhận là
`OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
từ `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` ngoài ra còn
cung cấp `markNotificationsRead` (và `inboxFor` trên `notifications`) song hành cùng
`OmnitronAlerts.markNotificationsRead` để đồng bộ hóa biên nhận đã đọc của hộp thư đến riêng tư
qua Netron (`daemon.inbox_changed`). Các thao tác thay đổi container trên
`OmnitronInfra` chấp nhận `ManagedContainerTarget` (`expectedContainerId`) để một
hành động cũ không thể tác động lên một container đã được tạo lại. Xem
[Di trú PostgreSQL bổ sung đã qua kiểm duyệt](./migrations.md#reviewed-additive-postgres-migrations).

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — dịch vụ `OmnitronDaemon` + mô hình xác thực
- [Kiến trúc](./architecture.md) — nơi các dịch vụ này cư trú
- [CLI](./cli.md) — hầu hết các lệnh đều ánh xạ trực tiếp tới một phương thức tại đây
- [Console](./console.md) — ứng dụng web sử dụng cùng các dịch vụ này
