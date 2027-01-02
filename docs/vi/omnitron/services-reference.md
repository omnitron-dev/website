---
sidebar_position: 6
id: "vi/omnitron/services-reference"
slug: "/vi/docs/omnitron/services-reference"
title: "Tham chiếu dịch vụ"
description: "Mọi dịch vụ RPC được daemon cung cấp — tên, phương thức, vai trò."
locale: "vi"
canonicalId: "omnitron/services-reference"
canonicalSha256: "1d214e0941c95b19"
---

# Tham chiếu dịch vụ {#services-reference}

Tra cứu id dịch vụ và số lượng phương thức công khai cho [mã nguồn đã lập chỉ mục](../reference/api-index.mdx) bên dưới. Vai trò, giới hạn truyền tải và các module được bật quyết định những lời gọi mà client có thể thực hiện. Quản trị viên cục bộ và peer đã đăng ký sử dụng các dịch vụ khác nhau để rà soát việc chuyển giao flow. [Xác thực daemon](./daemon.md#auth-flow)

Kiểm tra lại trang này từ thư mục gốc của repository website, thay thế đường dẫn mẫu
bằng bản checkout mã nguồn Omni bạn đã lấy riêng:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Quá trình kiểm tra đọc từng lớp dịch vụ và các phương thức `@Public` riêng của nó từ daemon và dịch vụ health Titan được import, sau đó so sánh chúng với bảng. Xem
[hướng dẫn checkout mã nguồn](../community/contributing.md#work-on-the-documentation).

## Chỉ mục nhanh {#quick-index}

| Tệp | Id dịch vụ (Netron) | Phương thức | Cổng vai trò (điển hình) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | quyền đọc control-plane (trạng thái); quản trị viên Unix cục bộ (địa chỉ điều khiển và xuất bản Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (quyền hiệu lực) + admin (tài khoản) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + phiên người dùng trực tiếp / CLI cục bộ tin cậy |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (đọc + xác nhận đã đọc của chính mình) + operator (thay đổi dữ liệu) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | hỗn hợp (5 allowAnonymous; 2 cần xác thực) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (đọc) + admin (thay đổi dữ liệu) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (lịch sử) + operator (triển khai/khôi phục) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (đăng ký, hủy đăng ký, thống kê) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer đọc, operator kiểm kê & giữ vị trí (`drainNode`/`resumeNode`), admin giải phóng ngoại tuyến |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator xem trước đồ thị và gửi đề xuất phòng. Quản trị viên quản lý kích hoạt, phân phối và xác nhận đã đọc. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Quản trị viên chuẩn bị, mời, thu hồi, phân phối và kiểm tra xác nhận nhận của controller đích. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Danh tính dịch vụ đã đăng ký và chấp nhận chuyển giao cho kiểm tra thăm dò peer và xác nhận nhận. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 31 | Viewer kiểm kê & quan sát lưu trữ, operator điều khiển container, chấp nhận lưu trữ control-plane, cơ chế bảo vệ từ chối/khôi phục & xác nhận commit, các hành động host và gateway bị hạn chế |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer cho truy vấn log và thống kê, `service_role` cho `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 59 | Viewer kiểm kê, operator thao tác bundle, admin sửa chữa, diễn tập, cài đặt ban đầu trên Linux sạch, chuyển đổi hệ thống, xác thực lại bước chuẩn bị và cập nhật cặp user-manager Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Mỗi thao tác kiểm tra danh tính đã đăng ký, chữ ký hoặc bằng chứng riêng của nghi thức. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + phiên người dùng trực tiếp / CLI cục bộ tin cậy |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer đọc và rà soát dừng; operator quản lý vòng đời, rà soát khởi động và kiểm tra bản phát hành; quản trị viên quản lý đăng ký, rà soát host/di trú/đặt vị trí, tải lại gateway cục bộ, di trú bản phát hành đã chuẩn bị, di trú PostgreSQL bổ sung đã rà soát và giao thức bên nhận thông tin xác thực máy |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer kiểm kê, operator xem trước kiểm thử, log, build và chứng thực, admin dọn dẹp và ghi đè |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Quản trị viên instance qua Unix socket cục bộ riêng tư. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Các hành động phòng của operator, công cụ theo phạm vi lượt và các adapter kết nối cục bộ. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Quyền đọc control-plane, sửa chữa hạn chế và các thao tác diễn tập chỉ dành cho máy |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (đọc); operator/admin (nạp dữ liệu) |

Việc tham gia cluster được cung cấp trên controller, worker và daemon độc lập:

| Tệp | Id dịch vụ (Netron) | Phương thức | Cổng vai trò |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | quyền đọc đã xác thực và hạ cấp quản trị viên |

Cùng với supervisor lõi:

| Tệp | Id dịch vụ | Phương thức | Cổng vai trò |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | hỗn hợp — xem [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon cung cấp facade metrics được bảo vệ theo vai trò và import dịch vụ health của Titan:

| Tệp | Id dịch vụ | Phương thức | Cổng vai trò |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Quyền đọc viewer/control-plane (bao gồm `getStorageStatus`); `flush` cho operator/control-plane; `cleanup` và `evictApp` cho admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` và `ready` công khai, 5 phương thức chi tiết yêu cầu quyền đọc control-plane |

`OmnitronMetrics` yêu cầu phân quyền cho mọi phương thức. Sử dụng `omnitron doctor` để kiểm tra những phương thức chẩn đoán nào một daemon cụ thể đang mở cho kết nối chưa xác thực. Công cụ này báo cáo bề mặt lộ diện quan sát được dưới dạng `auth.anonymous-surface`.

## Quy ước đặt tên {#naming-convention}

Hầu hết các id dịch vụ đều dùng dạng PascalCase `Omnitron<Subsystem>` không có
hậu tố phiên bản. `Health@1.0.0` là ngoại lệ và sẽ không được
đổi tên: id này là dạng có phiên bản riêng của Netron, được khai báo bởi
`@omnitron-dev/titan-health` cho mọi ứng dụng import
module này, nên omnitron không có quyền thay đổi nó. Hãy truy vấn kèm theo đầy đủ
hậu tố.

## Những gì `availableServices` liệt kê {#what-availableservices-lists}

Khi một `query_interface` thất bại, daemon sẽ ghi log các id mà nó có.
Danh sách đó là một **tập cha** của trang này: các ứng dụng được quản lý đăng ký
các dịch vụ riêng của chúng vào cùng registry Netron. Một ứng dụng có thể
đăng ký `TransformWorker` bên cạnh các dịch vụ của chính daemon.
Một cái tên xuất hiện trong danh sách đó không chứng tỏ đó là dịch vụ của daemon, và việc nó không có
trong trang này cũng không chứng tỏ là thiếu sót.

Truy vấn các dịch vụ thông qua cơ chế interface chuẩn của Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI và webapp thực hiện chính xác điều này ở tầng bên dưới. Các client
interface có định kiểu cho các dịch vụ daemon được phát hành từ
`@omnitron-dev/omnitron/dto/services` (bao gồm `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`,
và các interface khác); các dịch vụ IPC nội bộ riêng tư giữa daemon/guardian trên các
Unix socket cục bộ chuyên biệt (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) không được mở trên bus daemon công khai.

## Tóm tắt từng dịch vụ {#per-service-summary}

Mỗi tiểu mục liệt kê các phương thức bạn có thể gọi trực tiếp. Để xem đầy đủ kiểu tham số và kiểu trả về, hãy tham khảo `src/services/<name>.rpc-service.ts` và các kiểu `src/shared/dto/` mà nó import.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Quy tắc cảnh báo và cơ chế gửi cho các ngưỡng do người vận hành định nghĩa (chỉ số vượt ngưỡng, ứng dụng crash N lần, v.v.).

| Phương thức | Tác dụng |
| ------ | ------ |
| `getRules()` | Tất cả quy tắc cảnh báo |
| `createRule(...)` | Định nghĩa một quy tắc mới |
| `updateRule({id, expectedRevision?, ...})` | Cập nhật một phần quy tắc (`expectedRevision` tùy chọn giúp ngăn ngừa chỉnh sửa đồng thời) |
| `deleteRule({id, expectedRevision?})` | Xóa một quy tắc (`AlertRuleTarget` với `expectedRevision` tùy chọn) |
| `getEvents({ruleId?, status?, limit?})` | Các sự kiện cảnh báo đã kích hoạt |
| `acknowledgeAlert({alertId})` | Đánh dấu đã xác nhận (người xác nhận được suy ra từ phiên đã xác thực) |
| `getActiveAlerts({limit?, inboxFor?})` | Các cảnh báo đang kích hoạt, chưa được xử lý (truyền `inboxFor` để chiếu trạng thái đã đọc theo từng người dùng) |
| `markNotificationsRead({inboxFor, ids})` | Lưu biên nhận đã đọc trong hộp thư cảnh báo theo từng người dùng (`viewer`+) |
| `getSummary()` | Số lượng tổng hợp (open / acknowledged / resolved) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Xác thực người dùng, quản lý phiên, cấp phát JWT.

| Phương thức | Tác dụng |
| ------ | ------ |
| `signIn(credentials)` | Bắt đầu một phiên; trả về JWT + ID phiên |
| `validateToken({token})` | Xác minh JWT; trả về các claim |
| `validateSession({sessionId})` | Xác minh ID phiên |
| `refreshSession({sessionId})` | Gia hạn thời gian hết hạn của phiên |
| `signOut({sessionId})` | Hủy phiên |
| `getActiveSessions()` | Liệt kê các phiên đang hoạt động của chính bên gọi |
| `changePassword({oldPassword, newPassword})` | Tự đổi mật khẩu |

`signIn`, `validateToken`, `validateSession`, `refreshSession`, và `signOut` đều là `allowAnonymous` (ID phiên / token chính là thông tin xác thực). `getActiveSessions` và `changePassword` được đánh dấu `@Public({ auth: true })` — bất kỳ bên gọi nào đã xác thực đều có thể gọi, thao tác trên chính danh tính của mình (không yêu cầu quyền quản trị viên).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Sao lưu, khôi phục và lập lịch cơ sở dữ liệu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Sao lưu một lần cho một cơ sở dữ liệu |
| `createArtifactBackup({project, stack, kind, bucket?})` | Chụp lại `storage-objects` (bucket chỉ định rõ) hoặc `tor-keys` của một stack |
| `createAllBackups(...)` | Sao lưu mọi cơ sở dữ liệu đã đăng ký |
| `createFullBackup(...)` | Sao lưu toàn bộ bao gồm cả trạng thái ngoài cơ sở dữ liệu |
| `listBackups({database?})` | Liệt kê các bản sao lưu hiện có |
| `restoreBackup({backupId, operationId?})` | Khôi phục từ một bản sao lưu |
| `deleteBackup({backupId})` | Xóa một tệp sao lưu |
| `setSchedule({database, cron})` | Cấu hình sao lưu định kỳ |
| `getSchedule({database})` | Đọc lịch trình hiện tại |
| `listSchedules()` | Mọi lịch trình đã cấu hình |
| `getBackupStatus()` | Hạn mức truyền dữ liệu cơ sở dữ liệu hiệu lực, kết quả lịch trình, các lần chạy tiếp theo và mức độ bao phủ stack |
| `removeSchedule({database})` | Xóa một lịch trình |
| `listOperations()` | Các biên nhận sao lưu và khôi phục đang chờ xử lý, bao gồm các bản sao lưu không xác định đã được xem xét |
| `getOperation({id})` | Đọc một biên nhận thao tác được lưu giữ, hoặc `null` nếu không tồn tại |
| `cancelOperation({id, revision})` | Yêu cầu hủy đúng phiên bản thao tác đã được xem xét |
| `reconcileOperation({id, revision})` | Kiểm tra bằng chứng thực thi được lưu giữ sau khi mất quyền sở hữu backend; không bao giờ phát lại hiệu ứng |
| `acknowledgeUnknownBackup({id, revision, reason})` | Ghi nhận quyết định của quản trị viên cho phép sao lưu mới trong khi vẫn giữ nguyên kết quả không xác định và hạn chế khôi phục; khả dụng từ 0.4.13 |

Được điều khiển bởi các lệnh `omnitron backup`. Các thao tác đọc (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) yêu cầu quyền `viewer`; mọi thao tác thay đổi dữ liệu đều yêu cầu `admin`.

Một ID thao tác xác định một lần thử; việc dùng lại nó không thực thi lại quá trình sao lưu hoặc khôi phục. Hãy đọc biên nhận mới nhất trước khi hủy hoặc đối soát: phiên bản đã thay đổi sẽ bị từ chối. Thao tác hủy có thể trả về `cancelling` hoặc `unknown` khi việc hoàn tất chưa được xác nhận, và không hoàn tác các lệnh ghi cơ sở dữ liệu đã được áp dụng bởi quá trình khôi phục. Thao tác đối soát quan sát tài nguyên thực thi đã được ghi nhận; nó không thể suy luận thành công từ một tiến trình bị thiếu hoặc phát lại một thao tác chưa được xác nhận. Việc xem xét hành chính ghi nhận tác nhân đã xác thực và chính xác phiên bản; nó không chứng nhận bản lưu trữ hay dừng trình thực thi. Xem [xem xét bản sao lưu không xác định](./cli.md#backup-unknown-review) để biết điều kiện tiếp nhận trực tuyến/ngoại tuyến và yêu cầu runtime tương thích.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Quyền truy cập tương thích tới các bản ghi thao tác cũ theo từng ứng dụng.

| Phương thức | Tác dụng |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Từ chối: hãy dùng quy trình triển khai release/stack |
| `rollback({app, deployedBy?})` | Từ chối trước khi có bất kỳ thay đổi nào; chọn bản phát hành trước đó thông qua quy trình stack |
| `getHistory({app?, limit?})` | Các bản ghi thao tác cũ được lưu giữ; các nhãn không phải là bằng chứng artifact |
| `listDeployableApps()` | Danh sách rỗng: không có trình thực thi artifact theo từng ứng dụng nào được cài đặt |

Các nhãn chiến lược lịch sử được lưu giữ như những yêu cầu đã ghi nhận, không phải bằng chứng của một đợt triển khai đã thực hiện.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Khám phá các mục tiêu do Omnitron quản lý trên Docker và SSH.

| Phương thức | Tác dụng |
| ------ | ------ |
| `discoverContainers()` | Quét Docker cục bộ |
| `discoverNodes({hosts})` | Quét qua SSH các host được chỉ định |
| `scanAll()` | Quét kết hợp |

Được sử dụng bởi `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus sự kiện liên tiến trình qua Netron. Ứng dụng web đăng ký tại đây để nhận cập nhật giao diện trực tiếp.

| Phương thức | Tác dụng |
| ------ | ------ |
| `subscribe({channels, ...})` | Đăng ký một subscriber; trả về `subscriberId` |
| `unsubscribe()` | Hủy đăng ký thuộc về kết nối đang gọi |
| `getStats()` | Số lượng subscriber |

Cả ba phương thức đều chấp nhận `viewer`. Việc phát sự kiện là nội bộ của daemon.

Các hằng số kênh có kiểu rõ ràng và payload sự kiện được xuất từ `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — bao gồm `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, cùng các kiểu `DaemonEvent<T>` và `EventChannel`):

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

Các thao tác cụm nút liên máy chủ: đăng ký nút, rút tải (drain), đặt vai trò.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listNodes()` | Tất cả các nút đã đăng ký |
| `getNode({nodeId})` | Kiểm tra một nút |
| `getSummary()` | Trạng thái sức khỏe / số lượng tổng hợp |
| `registerNode(registration)` | Thêm một nút vào cụm |
| `removeNode({nodeId})` | Xóa nút |
| `setRole({nodeId, role})` | Nâng cấp / hạ cấp vai trò một nút |
| `drainNode({nodeId})` | Đặt lệnh tạm dừng phân bổ endpoint (`{ success, drainRevision }`); các tiến trình đang chạy vẫn tiếp tục hoạt động |
| `resumeNode({nodeId, drainRevision})` | Gỡ bỏ lệnh tạm dừng phân bổ khi nút có heartbeat mới (`<= 30s`) và khớp `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Gỡ bỏ lệnh tạm dừng phân bổ trên một nút ngoại tuyến và đánh dấu nó là ngoại tuyến (`admin`) |

Các thao tác đọc (`listNodes`, `getNode`, `getSummary`) yêu cầu quyền `viewer`; cập nhật danh mục nút và lệnh tạm dừng phân bổ (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) yêu cầu `operator`; `releaseOfflineNode` yêu cầu `admin`. Bộ lập lịch ghi nhận trạng thái hoạt động cục bộ đối chiếu với đăng ký của chính nó.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Kiểm tra sức khỏe chủ động — chạy kiểm tra HTTP / TCP / DB theo yêu cầu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `checkApp({appName, port?})` | Kiểm tra một ứng dụng |
| `checkApps()` | Kiểm tra mọi ứng dụng |
| `checkInfrastructure()` | Kiểm tra Postgres / Redis / v.v. |
| `checkAll()` | Báo cáo sức khỏe toàn nền tảng |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Danh mục hạ tầng đã cấp phát, điều khiển container và ingress do host sở hữu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `getState()` | Toàn bộ trạng thái hạ tầng (container, biến môi trường, mạng) |
| `listContainers({owner?}?)` | Tất cả container được quản lý (tùy chọn lọc theo `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Host / cổng / thông tin xác thực đã phân giải cho một dịch vụ logic |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Xem các dòng log cuối của một container |
| `startContainer({container, expectedContainerId?})` | Khởi động một container được quản lý (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Dừng một container được quản lý (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Xóa một container được quản lý (`ManagedContainerTarget`) |
| `reviewStack` | Kiểm tra hạ tầng stack hiện có để bảo toàn mà không đối soát nó |
| `provisionStack` / `inspectHostServices` | Đối soát hoặc kiểm tra hạ tầng trên host đang thực thi |
| `observeHostStartup` | Thăm dò các đơn vị host được chọn mà không đọc dòng lệnh, log hay thông tin xác thực |
| `selectGatewayModule` | Xác minh và chọn module Lua đã được xem xét trên một gateway được giữ lại trong điểm dừng nhận |
| `configureHostIngress` / `getHostIngress` | Cấu hình quyền sở hữu ingress hoặc đọc trạng thái đã cấu hình/quan sát được |
| `checkHostIngress` / `validateHostIngress` | Kiểm tra thay đổi đề xuất và xác thực đầu vào xuất bản |
| `applyHostIngress` / `removeHostIngress` | Xuất bản hoặc gỡ bỏ ingress của một chủ sở hữu kèm kiểm tra thế hệ |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Khôi phục chủ sở hữu hoặc hoàn tác một lần tiếp quản bằng thế hệ kỳ vọng |
| `recoverHostIngress` | Khôi phục một lần xuất bản ingress bị gián đoạn |
| `observeStorage` / `storageActivity` | Đọc biên lưu trữ cục bộ, giới hạn mount (`readyDecline?`, `commitReceipts?`) và các lượt đặt chỗ lô lưu trữ đang hoạt động/tạm dừng (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `guardStorageRecovery` / `readStorageRecovery` / `reserveStorage` / `submitStorage` / `settleStorage` / `acknowledgeStorageCommit` | Kiểm tra, bảo vệ chống từ chối chưa được phê duyệt hoặc các phiên khôi phục độc quyền, đặt chỗ, gửi, tất toán và xác nhận các biên nhận commit được lưu giữ cho các phiếu lô lưu trữ bộ điều khiển bị giới hạn (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` chấp nhận tùy chọn `declineId`, `headroom`, `commitKey` và `commitSuccessor` (`StorageStatusRequest`) và báo cáo `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard`, `declineAfterMs`, `recoveryPermitDigest`, `recoveryAcquiredMs`, `outstandingRetainCommit` và `commitReceipt`; `guardStorageDecline` ngăn một bộ điều khiển cũ chấp nhận lần ghi thứ hai sau một lần từ chối chưa được phê duyệt; `guardStorageRecovery` / `readStorageRecovery` gán và giải phóng một phiên khôi phục kế nhiệm cho mỗi phạm vi; `acknowledgeStorageCommit` giải phóng một khe tất toán `retainCommit: true` được lưu giữ sau khi xác nhận cục bộ; hỗ trợ `observedSettlement: true`, ràng buộc `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), `settleStorage({ ticket, outcome, snapshot?, recovery? })` mới sau khi ghi, và rút lại chưa có người nhận thông qua `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

`viewer` có thể đọc danh mục và log. Việc khởi động, dừng và xóa container yêu cầu `operator` hoặc `admin`. Thông tin kết nối, cấp phát, kiểm tra host và lựa chọn gateway chấp nhận `operator`, `admin` và các máy đã xác thực. Cấu hình ingress, hoàn tác tiếp quản và khôi phục yêu cầu `admin` hoặc `service_role`. Một thông tin xác thực dịch vụ chỉ cấp quyền cho các phương thức chấp nhận nó.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Tích hợp Kubernetes.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Liệt kê các pod |
| `getPod({name, namespace?})` | Lấy một pod |
| `deletePod({name, namespace?})` | Xóa pod |
| `getPodLogs({name, namespace?, tail?})` | Theo dõi phần cuối log |
| `listDeployments({namespace?})` | Liệt kê các deployment |
| `scaleDeployment({name, replicas, namespace?})` | Thay đổi số lượng bản sao (scale) |
| `restartDeployment({name, namespace?})` | Khởi động lại cuốn chiếu (rolling restart) |
| `listServices({namespace?})` | Liệt kê các service |
| `execInPod({pod, command, namespace?})` | Chạy lệnh trong pod |

Được điều khiển bởi `omnitron k8s ...`. Mọi phương thức đều yêu cầu quyền `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Truy vấn + truyền phát (streaming) log.

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc log |
| `getLogStats()` | Thống kê kích thước log + xoay vòng (rotation) theo từng ứng dụng |
| `getIngestionStats()` | Tổng số log đã thu nạp / bị loại bỏ và độ sâu bộ đệm |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | `tail` mục gần nhất, cũ nhất trước (mặc định 100) |
| `readLocalLaunchLogs({handles, ...})` | Phân trang các hàng cơ sở dữ liệu `logs` cục bộ tại nút nhận (`nodeId IS NULL`) cho các handle đã xác nhận và cửa sổ khởi chạy (`service_role`) |

`omnitron logs` gọi `queryLogs` hoặc `streamLogs`. Lưu ý rằng bộ lọc toàn văn là `search`, không phải `grep`, và `streamLogs` hoạt động theo cơ chế thăm dò (poll) — nó trả về một trang kết thúc tại thời điểm hiện tại, chứ không giữ một kết nối đăng ký (subscription) mở liên tục.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Sử dụng `OmnitronNodes` để kiểm tra một máy đã đăng ký, xem lịch sử tình trạng (health) hoặc quản lý phần mềm trên máy đó. Xem [Phân phối và khôi phục Linux](./cluster.md#linux-system-delivery) để biết thứ tự các thao tác.

| Danh mục phương thức | Các phương thức |
| --------------- | ------- |
| Danh mục thiết bị (Inventory) | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kiểm tra | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Lịch sử | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Khác | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon từ xa | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh và telemetry | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Sửa chữa dữ liệu lịch sử (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Thao tác bundle | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Diễn tập phân phối cảnh báo](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Khôi phục stage thụ động | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Cài đặt Linux ban đầu (admin) | `installInitialNode({nodeId, id})`, `getInitialNodeInstall({nodeId})` (`InitialNodeInstall`; yêu cầu bản build controller sạch và ghi nhận kiểm toán `node.initial.<phase>`) |
| Phân phối và kích hoạt hệ thống | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Cập nhật cặp user-manager (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Nâng cấp | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Triển khai backend được quản lý | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (cung cấp `preflightSelectionRevision` trên `KernelRolloutTarget`) |

Bao gồm cơ chế thanh thời gian hoạt động (uptime-bar) mà ứng dụng web sử dụng để vẽ các thanh khả dụng màu xanh lá/vàng/đỏ.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Tự động hóa Xec và shell, được dùng chung bởi Console, CLI và MCP cục bộ. Từ Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` và các run ID ổn định do bên gọi tạo ra cùng chia sẻ một hợp đồng thực thi bền vững (durable execution contract). Mọi phương thức đều yêu cầu quyền `admin`; phiên làm việc của người dùng được xác thực lại tại ranh giới dịch vụ. Các thao tác thay đổi trạng thái (mutation) phải ghi nhận ý định kiểm toán (audit intent) trước khi có hiệu lực.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createPipeline(definition)` | Định nghĩa một pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Thay thế có điều kiện định nghĩa đã rà soát, giữ nguyên ID và lịch sử chạy của nó |
| `getPipeline({id, workspace?})` | Đọc một pipeline, phiên bản (revision) và khả năng cập nhật có điều kiện của nó |
| `listPipelines(query?)` | Liệt kê các định nghĩa đã đăng ký (tùy chọn truy vấn phân trang/lọc) |
| `listWorkspace({project, stack?, limit?})` | Trả về các định nghĩa và tóm tắt lịch sử chạy cho workspace được chọn. Các định nghĩa sử dụng mục tiêu hiện tại của chúng còn các lượt chạy sử dụng mục tiêu đã được ghi nhận khi tiếp nhận (admission). |
| `deletePipeline({id})` | Xóa bỏ một pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Lưu trữ bền vững một yêu cầu ổn định mà không thực thi nó |
| `startRun({runId, expectedDigest, params?})` | Nhận xử lý yêu cầu đã rà soát một lần duy nhất, hoặc khôi phục biên nhận hiện có của nó |
| `resumeRun({runId, expectedDigest, params?})` | Tiếp tục từ điểm kiểm tra (checkpoint) đã rà soát, bảo toàn phần việc đã hoàn thành và chặn các tác động chưa chắc chắn |
| `reconcileRun({runId})` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối (dispatch), giữ lại trạng thái hội tụ mục tiêu hoặc kết quả chưa xác định |
| `executePipeline({runId, id, expectedRevision, params?})` | Chuẩn bị và bắt đầu chạy thông qua cùng hợp đồng run-ID ổn định |
| `cancelRun({runId})` | Yêu cầu hủy và chờ quá trình thực thi thuộc quyền sở hữu kết thúc, trả về `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | Thông tin một lượt chạy kèm đầu ra giới hạn theo từng bước, `remoteOutcome?: 'completed' \| 'unconfirmed'` và thông tin chẩn đoán |
| `listRuns({pipelineId?, limit?})` | Tóm tắt lịch sử có giới hạn; không bao gồm đầu ra từng bước và tham số |
| `inspectPhysicalRestore({project, stack, ...})` | Kiểm tra một đợt diễn tập khôi phục vật lý PostgreSQL và các bằng chứng đã ghi nhận của nó |

Xem [Tự động hóa Xec](./automation.md) để biết các giới hạn thực thi, rà soát phiên bản (revision), hủy bỏ và khôi phục khi lỗi. Một bước `kind: "release"` mang theo `PipelineReleaseTarget`: project đã đăng ký, stack, app, danh tính artifact tạo ra và điểm vào đã biên dịch tương đối với gói (package-relative compiled entry). Chủ sở hữu thường trú (resident owner) đã xác minh sẽ cung cấp tệp thực thi. Các bản ghi `PipelineReleaseExecution` theo từng lần thử giữ cho bằng chứng cài đặt và chủ sở hữu quan sát được tách biệt khỏi định nghĩa đã lưu. Xem [các bước release được ghim](./automation.md#execute-a-pinned-release). Tiến trình con (child process) không phải là sandbox cho mã agent không đáng tin cậy.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` chỉ dành cho quản trị viên (admin-only): phương thức này thu thập các khai báo bootstrap trong các tiến trình con có giới hạn và lưu trữ snapshot thành công gần nhất. Nó trả về `refreshed` cùng danh sách `failures` theo từng ứng dụng, đồng thời giữ lại metadata trước đó nếu xảy ra lỗi. Các phương thức dành cho người xem (`viewer`) là `getTopology` và `getTopologyWorkspace` sẽ báo cáo nguồn khai báo, thời điểm thu thập và các cảnh báo về phạm vi bao phủ mà không cần import mã bootstrap. Xem [phạm vi bao phủ khai báo](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` là một thao tác tường minh dành cho người xem (`viewer`). Phương thức này so sánh mã hash và số byte của các bản lưu trữ được giữ lại với danh mục phát hành, báo cáo các điểm vào đã cài đặt bị chỉnh sửa cùng metadata bản dựng của framework, và không bao giờ tạo biên nhận khởi chạy. Phương thức tương ứng trên node là `OmnitronDaemon.inspectInstalledArtifacts({ names })` chấp nhận các khóa kiểm kê chủ sở hữu chuẩn hóa và cho phép cả người đọc lẫn các danh tính dịch vụ cụm đã xác thực truy cập. Cả hai đều ở chế độ chỉ đọc, có giới hạn tài nguyên và không nằm trong vòng lặp thăm dò trạng thái. Xem [bằng chứng phát hành](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` là một thao tác dành cho người xem (`viewer`). Phương thức này trả về các bước kiểm tra điều kiện tiên quyết có gắn dấu thời gian, các thay đổi dự kiến và phần phạm vi chưa được xác minh một cách tường minh mà không cấp phát tài nguyên hay import mã bootstrap của ứng dụng. Các tên cấu hình đã nhập sẽ phân giải về cùng phạm vi runtime như khi Start; báo cáo vẫn giữ nguyên tên dự án và tên stack công khai. Nhiều người đọc đồng thời sẽ dùng chung một phiên kiểm tra đang chạy. Xem [mức độ sẵn sàng trước khi khởi chạy](./console.md#stacks).

Bộ đăng ký dự án và stack cung cấp các kiểm tra bản phát hành, thao tác tài khoản, quyền sở hữu hạ tầng và biên nhận vòng đời theo từng node.

| Nhóm phương thức | Các phương thức |
| ---------------- | --------------- |
| Dự án | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Ứng dụng dự án và topology | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace đích | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Kiểm kê stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Vòng đời | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Quyền sở hữu hạ tầng | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Cấu hình host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Tài khoản stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Dừng và khôi phục phía node nhận | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Định tuyến và bàn giao phía node nhận | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Phân bổ vị trí | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Chuẩn bị bản phát hành | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Di trú và khôi phục | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Triển khai | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` và `migrateRelease` (chỉ dành cho admin) xem xét và chạy các bản di trú phát hành cục bộ đã chuẩn bị đối với các ràng buộc PostgreSQL được giữ lại cùng sổ cái theo từng chương trình (bị từ chối bởi `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (chỉ dành cho admin) gắn bộ đếm số lần thử dùng một lần trên controller cho việc điều phối phát hành có thể tiếp tục lại, `checkRelease`/`deployReviewedRelease` chấp nhận `applicationChange` (`{ add }` hoặc `{ returnOf }`) khi dùng `infrastructure: 'preserve'`, và `stackMaintenance` hỗ trợ thêm các thao tác bảo trì cặp người dùng đã được xem xét `'review' | 'hold' | 'verify' | 'release'` với `userHold` (trả về `UserMaintenanceReceipt` và `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` chỉ dành cho admin. Khi không có `review`, phương thức này xem trước quá trình tải lại gateway trên working-tree cục bộ cho một thay đổi `lua/*.lua` duy nhất giữa hai commit Git 40 ký tự khác nhau trên bản checkout đã gắn và container được bảo toàn (`operation: 'reload'` hoặc `'adopt'`). Việc truyền `retainedStop` (UUID v4 viết thường của thao tác dừng `--keep-infrastructure` hiện tại đã hoàn tất trên một stack cục bộ đang bị vô hiệu hóa) sẽ xem xét một cold checkout gateway mà không khởi chạy ứng dụng (`savedStart: null`, `launch: 'separate-review-required'`). Việc truyền chuỗi digest SHA-256 64 ký tự `review` được trả về sẽ áp dụng chính xác quá trình chuyển đổi đó và ghi nhật ký kiểm toán `project.infrastructure.reload-gateway` (bao gồm cả `retainedStop` nếu có) mà không lưu lại đường dẫn cục bộ, nội dung tệp hay quan sát từ worker.

`reviewGatewayPreparation` và `retryPublishedApplications` (cả hai đều chỉ dành cho admin) phối hợp quá trình khôi phục đã được xem xét sau khi một lần tải lên gateway trực tiếp bị từ chối. `reviewGatewayPreparation` xác minh cả hai cây ứng dụng đã cài đặt, bộ chọn trực tiếp, thế hệ đang phục vụ và bằng chứng từ chối dưới một host lease, trả về `{ gatewayReview }`. Truyền `gatewayReview` vào `retryPublishedApplications` sẽ thực hiện một lần thử lại chỉ dành cho tài nguyên tĩnh duy nhất mà không cần cài đặt lại ứng dụng, thay đổi bộ chọn hay tải lại gateway.

`updateProject({ name, path })` thay đổi vị trí đã đăng ký trong khi vẫn giữ nguyên tên dự án, lịch sử đăng ký, cài đặt các stack đang bật và namespace của workspace. Tên thư mục cơ sở không phải là yêu cầu đổi tên. Hãy dừng các stack đang chạy hoặc đang khởi động trước khi di chuyển dự án sang một thư mục phát hành khác. Cấu hình sẽ được tải lại từ đường dẫn mới trong lần khởi chạy tiếp theo. Một đường dẫn bị từ chối sẽ giữ nguyên thông tin đăng ký như cũ. Hãy sử dụng thư mục phát hành bất biến cho các bản cập nhật; nếu không, symlink `current` có thể thay đổi sẽ khiến định nghĩa tiến trình và danh tính gói đã cài đặt không khớp nhau.

Phân quyền: toàn bộ các thao tác đọc (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) yêu cầu quyền `viewer`; `startStack`, `stopStack` và `resumeInstalledStack` yêu cầu `operator`; các thao tác CRUD dự án (`addProject`, `updateProject`, `removeProject`) và CRUD stack (`createStack`, `deleteStack`) yêu cầu `admin`. Các thao tác thay đổi mục tiêu (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) cũng yêu cầu `admin`. Chúng lưu trữ ý định mục tiêu, không phải cấu hình triển khai thực thi. Xem [giao ước workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` và `stopStack({ project, stack, review?, keepInfrastructure? })` dùng chung một chế độ boolean nghiêm ngặt. Nếu bỏ qua hoặc truyền `false`, các container của stack sẽ bị xóa sau khi ứng dụng dừng; nếu là `true`, chúng cùng quyền sở hữu tương ứng sẽ được giữ lại. Chuỗi, số và `null` đều không hợp lệ. Chế độ này là một phần của digest xem xét, kế hoạch trên node và giấy phép cụm đã ký; việc thay đổi chế độ sẽ làm mất hiệu lực bản xem xét. Biên nhận giữ lại đã xác nhận sẽ ghi nhận `keepInfrastructure: true`, `keptContainers` và một danh sách `removedContainers` rỗng. Trường công khai `stopOperation.keepInfrastructure` mang chế độ đã chọn xuyên suốt các lần tải lại trang và backend. Việc giữ lại hạ tầng vẫn bảo toàn lựa chọn bản phát hành nhưng vô hiệu hóa tự động khởi chạy ứng dụng, giống như khi dừng hoàn toàn. Cơ chế này không tạo thêm luồng thực thi chỉ dành cho quản trị viên hay cấp quyền thay đổi dữ liệu cho người xem.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD cho secret đã mã hóa.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `get({key})` | Giải mã và đọc một secret |
| `set({key, value})` | Mã hóa và lưu trữ |
| `delete({key})` | Xóa |
| `list()` | Liệt kê các khóa (ẩn giá trị) |
| `generate({key, bytes?, encoding?})` | Tạo và lưu một secret ngẫu nhiên mà không trả về bản rõ |
| `copy({from, to})` | Sao chép một secret giữa các khóa vault mà không làm lộ bản rõ |

Luôn yêu cầu quyền `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Đồng bộ hóa trạng thái liên daemon (giao tiếp giữa các dịch vụ, được sử dụng ở chế độ cụm).

| Phương thức | Tác dụng |
| ----------- | -------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Lấy dữ liệu đồng bộ đang chờ xử lý |
| `issueAlertDrill()` | Đưa một sự cố kiểm thử có đánh dấu vào hàng đợi trên worker cho controller đã xác thực |
| `inspectAlertDrill(ticket)` | Đọc bằng chứng từ worker cho ticket gốc. Cả hai phương thức diễn tập đều yêu cầu `service_role`. |
| `ackDrained({ids, receipt?})` | Xác nhận những dữ liệu mà bên gọi đã tiếp nhận bền vững |
| `getSyncStatus()` | Trạng thái đồng bộ hiện tại |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Đọc một trang giới hạn các số liệu lịch sử được giữ lại; dành cho quản trị viên hoặc danh tính dịch vụ |
| `acknowledgeReconciliation({proofs})` | Đối soát bằng chứng được giữ lại với các bằng chứng cơ sở dữ liệu gắn với payload (chỉ dành cho danh tính dịch vụ) |

`drainBuffer` và `readUnverifiedMetrics` chấp nhận quản trị viên và các máy đã xác thực. Chỉ `service_role` mới có thể xác nhận một batch đã rút hoặc đối soát bằng chứng lịch sử. Quản trị viên kiểm tra và sửa chữa các bản ghi thông qua `OmnitronNodes.reconcileNodeMetrics` trên controller. Kiểm tra là chế độ mặc định. Truyền `restore: true` để sửa chữa. Controller gắn từng batch với kết nối node đã xác thực của nó. Tất cả các vai trò có quyền đọc trên Console và máy đã xác thực đều có thể gọi `getSyncStatus`.

Sao chép trong môi trường production sử dụng kết nối mesh đã xác thực của master để kéo các batch `drainBuffer` từ từng slave. Master tiếp nhận một batch trước khi gọi `ackDrained`; các mục đang chờ vẫn khả dụng để thử lại cho đến khi được xác nhận. Các mục bị từ chối vẫn ở trạng thái chờ. Các mục bị loại bỏ vĩnh viễn được ghi nhật ký dưới dạng lỗi và xác nhận một cách tường minh.

Hãy kiểm tra các mục đang chờ, lần xác nhận gần nhất, khả năng kết nối tới node và nhật ký mesh khi chẩn đoán quá trình sao chép. Một kết quả đọc không khả dụng đồng nghĩa với trạng thái không xác định, không phải hàng đợi tồn đọng rỗng.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Kiểm kê host.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `getSnapshot({ fresh?, section? }?)` | CPU, bộ nhớ, điểm gắn kết, giao diện mạng ngoài, container và daemon đang chạy của host. Một lượt đọc mới sẽ chờ một lần thu thập dùng chung khi snapshot trong bộ nhớ đệm đã cũ; truyền `{ fresh: true, section: 'disks' }` để nhận một `DiskSnapshot` gọn nhẹ. |

Ứng dụng web sử dụng phương thức này cho thẻ thông tin host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Phương thức | Vai trò | Tác dụng |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Thống kê relay cho các trình đọc được ủy quyền và máy ngang hàng trên master |
| `previewReset({ scope })` | `admin` | Xem trước kích thước các bảng bị ảnh hưởng (`TelemetryResetPreview`) và cấp một UUID phê duyệt dùng một lần có hiệu lực trong 2 phút |
| `resetHistory({ scope, review })` | `admin` | Xác minh bản phê duyệt đã gắn kết, làm trống các bảng đã chọn và commit biên nhận kiểm toán `telemetry.reset` trong một giao dịch duy nhất (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Tra cứu `TelemetryResetResult` đã commit (hoặc `null`) sau khi phản hồi xác nhận bị thất lạc |

Các worker sử dụng giao thức `OmnitronSync` đã xác thực để sao chép log và metric; một controller sẽ xác nhận dữ liệu đã commit (xem [bằng chứng sao chép](./cluster.md)).

Các thao tác đặt lại yêu cầu một controller PostgreSQL có bật lưu trữ kiểm toán (các worker/slave và daemon chỉ dùng SQLite sẽ từ chối chúng). Mỗi bản phê duyệt được gắn kết với `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) của người gọi và danh tính cơ sở dữ liệu/bảng (`oid` và `pg_relation_filenode`), hết hạn sau 120 giây và được tiêu thụ trước khi quá trình thực thi cơ sở dữ liệu bắt đầu.

Các DTO dùng chung và trình kiểm tra kiểu lúc chạy được export từ `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` và `isTelemetryResetResult`. Xem [`omnitron telemetry reset`](./cli.md#telemetry-reset) và [Đặt lại lịch sử telemetry](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Các controller, worker và daemon độc lập báo cáo sự tham gia của mình. Một controller đã đăng ký tham gia còn báo cáo thêm lease PostgreSQL của nó.

| Phương thức | Tác dụng |
| --- | --- |
| `getClusterState()` | Quyền hạn, lý do, epoch bền vững, độ mới của lease, leader được quan sát và số lượng peer |
| `stepDown()` | Hạ cấp cục bộ và giải phóng epoch của controller này |
| `isLeader()` | Liệu node này có đang nắm giữ một lease mới đã được xác nhận hay không |

Mọi thao tác đọc đều yêu cầu vai trò viewer/operator/admin hoặc danh tính dịch vụ control-plane. Thao tác hạ cấp yêu cầu quản trị viên. Các phương thức bỏ phiếu và heartbeat ẩn danh trước đây đã bị loại bỏ. Một quan sát về lease không phải là hàng rào bảo vệ cho các tác dụng từ xa; xem [điều phối cụm](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Thu nhận và truy vấn trace phân tán.

| Phương thức | Tác dụng |
| ------ | ------ |
| `ingestSpan(span)` | Đẩy một span đơn lẻ |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Lấy một trace |
| `queryTraces(filter)` | Lọc theo dịch vụ / thao tác / thời lượng / thẻ / khoảng thời gian |
| `getServiceMap()` | Sơ đồ cấu trúc gọi dịch vụ được suy xuất |

## Tóm tắt vai trò xác thực {#auth-role-recap}

| Vai trò     | Thành viên                         | Khả năng điển hình |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Kiểm tra chỉ đọc |
| `operator`  | `operator`, `admin`                | Vòng đời + mở rộng quy mô |
| `admin`     | Chỉ `admin`                        | Thực thi tùy ý, tự động hóa, SSH, tắt hệ thống, secrets, thay đổi vai trò |
| ẩn danh     | bất kỳ ai có quyền truy cập socket | `ping` và các endpoint đăng nhập/phiên công khai |

Các phương thức trên cùng một dịch vụ có thể có vai trò khác nhau:
- `OmnitronAuth.signIn` là ẩn danh; `OmnitronAuth.getActiveSessions` yêu cầu bất kỳ người gọi nào đã xác thực (`@Public({ auth: true })`), thao tác trên danh tính riêng của người gọi — không giới hạn chỉ cho admin.
- `OmnitronProject.listProjects` là viewer; `OmnitronProject.startStack` là operator; `OmnitronProject.deleteStack` là admin.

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

Cùng đoạn mã đó cũng hoạt động với một daemon từ xa bằng cách đổi URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` cũng export các hàm trợ giúp control-plane dùng chung bao gồm `isLostRpcAcknowledgement` (phân biệt mất kết nối truyền tải mơ hồ với việc từ chối RPC đã được xác nhận), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` và `projectStarterOptions`.

### Khai báo bootstrap chỉ nhận request — `defineRequestOnly` {#define-request-only}

Khi một artifact bootstrap đã niêm phong phải chấp nhận các request trên một độ lệch cổng được dịch chuyển trong khi trì hoãn các tác vụ nền có tác dụng phụ cho đến khi được xác minh rõ ràng, hãy export định nghĩa của nó bằng `defineRequestOnly(input, spec)` từ `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Nó lọc bỏ các module chỉ chạy nền không có cổng lắng nghe hoặc topology được phơi bày, áp dụng `spec.portOffset`, và niêm phong các lifecycle hook để các trình đọc metadata và process owner thông thường không thể vô tình khởi động các worker bị trì hoãn.

## Các mẫu phản thiết kế {#anti-patterns}

- **Gọi các phương thức làm thay đổi trạng thái qua public TCP plane mà không có RBAC.** Các phương thức cấp operator làm thay đổi trạng thái ứng dụng — chỉ phơi bày phía sau cơ chế xác thực phù hợp.
- **Thực hiện các lời gọi chạy dài trên RPC.** Một số phương thức (triển khai, khôi phục sao lưu) có thể chạy trong nhiều phút — hãy ưu tiên mô hình fire-and-forget (khởi chạy tác vụ; thăm dò trạng thái) thay vì giữ kết nối RPC quá lâu.
- **Gửi telemetry chưa xác thực tới daemon.** Các worker được quản lý giữ lại các mục sao chép trong outbox của chúng. Hãy giám sát quá trình phân phối thông qua node đã đăng ký và các biên nhận lưu trữ bền vững của nó.
- **Coi `OmnitronSync` như một API công khai.** Đó là đường ống nội bộ giữa các daemon. Hình dạng của nó có thể thay đổi giữa các bản phát hành mà không cần báo trước.

## Dịch vụ phát hành và kiểm toán {#release-and-audit-services}

`OmnitronRelease` cung cấp `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` và `deployments`. Operator có thể sử dụng `previewTests` để kiểm tra danh sách kiểm thử được chọn tại bản sửa đổi dự án được yêu cầu trước khi bắt đầu build; cả `projectCommit` và `testBase` đều chấp nhận các Git OID dạng chữ thường đầy đủ 40 ký tự SHA-1 hoặc 64 ký tự SHA-256 và phải dùng chung một định dạng đối tượng. `prune` (chỉ dành cho admin) chấp nhận phạm vi `project` tùy chọn, bảo vệ các lựa chọn stack đang hoạt động (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, và bằng chứng worker hoặc consumer) cùng với lịch sử kiểm toán, từ chối `apply: true` kiểu cũ, và yêu cầu chuỗi digest `review` hex 64 ký tự do bản xem trước của nó trả về trước khi xóa artifact. Trong kho lưu trữ phát hành riêng mặc định của controller (khi `OMNITRON_RELEASES_DIR` không được thiết lập và không có bản build nào đang hoạt động hoặc đang xếp hàng), các đợt triển khai ứng dụng đã xác nhận cũng tự động thu hồi các bản lưu trữ ứng dụng lỗi thời không còn được tham chiếu trong khi vẫn bảo toàn các mục tiêu khôi phục, đường dẫn gateway `statics/`, danh tính manifest và log chuẩn bị (ghi lại các mục kiểm toán `release.retention.archived` hoặc `release.retention.deferred`). Quá trình thực thi build và trạng thái artifact tách biệt với lịch sử triển khai. Xem [Phát hành và xác minh](./releases.md) để biết quy trình làm việc.

`OmnitronAudit` phơi bày `available` và `list`, cả hai đều giới hạn cho quản trị viên. Hãy kiểm tra tính khả dụng trước khi diễn giải một kết quả trống là bằng chứng cho thấy không có thao tác nào diễn ra. Nhật ký kiểm toán ghi lại ai đã yêu cầu các thay đổi trên control-plane và kết quả của chúng.

## Quản trị Console và SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Xem [Quyền truy cập Console](./access.md) để biết chi tiết về giao dịch, kiểm toán và thu hồi phiên.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Xem [Không gian làm việc SSH](./terminal.md) để biết về quyền sở hữu, xác minh host và I/O nhị phân có giới hạn. Cả hai dịch vụ đều được đăng ký trên master; chúng không phải là API quản lý người dùng của ứng dụng.

## Các phương thức dịch vụ daemon bổ sung {#additional-daemon-service-methods}

| Dịch vụ | Các phương thức công khai |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Các dịch vụ không gian làm việc tệp {#file-workspace-services}

| Tệp | ID dịch vụ | Phương thức | Cổng kiểm soát vai trò |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + phiên người dùng trực tiếp / CLI cục bộ tin cậy |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | danh tính dịch vụ mesh đã xác thực |

`OmnitronFiles` là API quản trị viên chỉ có trên master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Mỗi lời gọi đều xác thực lại quyền hạn của con người; các thao tác thay đổi dữ liệu và đọc nội dung đều yêu cầu mục đích kiểm toán.

`OmnitronFileNode` chạy trên mỗi node và phơi bày `invoke` (giao thức tệp định kiểu v1 cho quyền truy cập hệ điều hành, staging riêng tư và biên nhận ghi bền vững) và `confirmArchiveRetirement` (thông báo bên nhận chỉ dành cho slave nhằm xác minh các bản lưu trữ truyền tải đã thu hồi sau khi thăng cấp bản phát hành được xác nhận) dành riêng cho các máy ngang hàng dịch vụ control-plane đã xác thực (`service_role`). Đây không phải là một proxy RPC cho trình duyệt hay ứng dụng. Xem [Không gian làm việc tệp](./files.md).


Các thao tác dừng, tiếp tục, định tuyến và bàn giao phía bên nhận trong `OmnitronProject` chỉ chấp nhận thông tin xác thực máy đã được xác thực. `stopStack` và `resumeInstalledStack` điều phối chúng thay mặt cho một operator. Các node xác minh quyền sở hữu và điều kiện tiếp nhận trước khi áp dụng tác dụng. Các biên nhận bền vững của chúng luôn sẵn sàng cho controller truy xuất sau khi xảy ra gián đoạn truyền tải.

`OmnitronProject` cũng điều phối các đợt migration PostgreSQL bổ sung đã được phê duyệt thông qua sáu phương thức (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), ủy quyền việc rào chắn trình ghi và lưu trữ kết quả bền vững cho dịch vụ Unix-socket cục bộ độc lập `OmnitronPreservedDataOwner` của bên nhận (`serveMigrationDataOwner` từ `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` ngoài ra còn phơi bày `markNotificationsRead` (và `inboxFor` trên `notifications`) cùng với `OmnitronAlerts.markNotificationsRead` để đồng bộ hóa các biên nhận đã đọc trong hộp thư riêng qua Netron (`daemon.inbox_changed`). Các thao tác thay đổi container trên `OmnitronInfra` chấp nhận `ManagedContainerTarget` (`expectedContainerId`) để một hành động cũ không thể tác động lên một container đã được tạo lại. Xem [Migration PostgreSQL bổ sung đã được phê duyệt](./migrations.md#reviewed-additive-postgres-migrations).

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — dịch vụ `OmnitronDaemon` + mô hình xác thực
- [Kiến trúc](./architecture.md) — nơi các dịch vụ này hoạt động
- [CLI](./cli.md) — hầu hết các lệnh ánh xạ trực tiếp tới một phương thức ở đây
- [Console](./console.md) — ứng dụng web sử dụng cùng các dịch vụ này
