---
sidebar_position: 6
id: "vi/omnitron/services-reference"
slug: "/vi/docs/omnitron/services-reference"
title: "Tham chiếu các dịch vụ"
description: "Mọi dịch vụ RPC được daemon cung cấp — tên, phương thức, vai trò."
locale: "vi"
canonicalId: "omnitron/services-reference"
canonicalSha256: "72e342486d11c7d8"
---

# Tham chiếu các dịch vụ {#services-reference}

Tra cứu id dịch vụ và số lượng phương thức công khai cho [mã nguồn được lập chỉ mục](../reference/api-index.mdx) bên dưới. Vai trò, các giới hạn tầng truyền tải và những module được bật sẽ quyết định client có thể thực hiện lời gọi nào. Quản trị viên cục bộ và peer đã đăng ký sử dụng các dịch vụ khác nhau để xem xét việc chuyển giao flow. [Xác thực daemon](./daemon.md#auth-flow)

Kiểm tra lại trang này từ thư mục gốc của kho lưu trữ website, thay thế đường dẫn mẫu
bằng bản checkout mã nguồn Omni bạn đã lấy riêng:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Quá trình kiểm tra đọc từng lớp dịch vụ cùng các phương thức `@Public` của riêng nó từ daemon và dịch vụ kiểm tra sức khỏe Titan được import, sau đó đối chiếu với bảng. Xem
[hướng dẫn checkout mã nguồn](../community/contributing.md#work-on-the-documentation).

## Chỉ mục nhanh {#quick-index}

| Tệp | Id dịch vụ (Netron) | Phương thức | Cổng vai trò (điển hình) |
| ---- | ------------------- | ----------- | ------------------------ |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | đọc control-plane (trạng thái); quản trị viên Unix cục bộ (địa chỉ điều khiển và xuất bản Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (quyền hiệu lực) + admin (tài khoản) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (đọc + xác nhận đã đọc của chính mình) + operator (thay đổi trạng thái) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | hỗn hợp (5 allowAnonymous; 2 yêu cầu xác thực) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (đọc) + admin (thay đổi trạng thái) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (lịch sử) + operator (triển khai/khôi phục) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (đăng ký, hủy đăng ký, thống kê) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer đọc, operator kiểm kê & giữ vị trí (`drainNode`/`resumeNode`), admin phát hành ngoại tuyến |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator xem trước đồ thị và gửi đề xuất phòng. Quản trị viên quản lý kích hoạt, phân phối và xác nhận đã đọc. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Quản trị viên chuẩn bị, mời, thu hồi, phân phối và kiểm tra biên nhận của controller tiếp nhận. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Danh tính dịch vụ đã đăng ký và cấp phép truyền tải cho kiểm tra thăm dò và biên nhận của peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Viewer kiểm kê & quan sát lưu trữ, operator điều khiển container, cấp phép lưu trữ control-plane, các thao tác host và gateway bị giới hạn |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer cho truy vấn log và thống kê, `service_role` cho `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Viewer kiểm kê, operator thao tác bundle, admin sửa chữa, diễn tập và chuyển đổi hệ thống |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Mỗi thao tác kiểm tra danh tính đã đăng ký, chữ ký hoặc bằng chứng riêng của nghi thức. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer đọc và rà soát dừng; operator vòng đời, rà soát khởi động và kiểm tra bản phát hành; quản trị viên quản lý đăng ký, rà soát host/di trú/đặt lịch, tải lại gateway cục bộ, các bản di trú phát hành đã chuẩn bị, các bản di trú PostgreSQL bổ sung đã qua rà soát và giao thức bên nhận thông tin xác thực máy |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer kiểm kê, operator xem trước kiểm thử, log, build và chứng thực, admin cắt tỉa và ghi đè |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Quản trị viên instance qua Unix socket cục bộ riêng tư. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Thao tác phòng của operator, công cụ theo phạm vi lượt và các adapter kết nối cục bộ. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Đọc control-plane, sửa chữa giới hạn và các thao tác diễn tập chỉ dành cho máy |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (đọc); operator/admin (nạp dữ liệu) |

Khả năng tham gia cụm được cung cấp trên controller, worker và daemon độc lập:

| Tệp | Id dịch vụ (Netron) | Phương thức | Cổng vai trò |
| ---- | ------------------- | ----------- | ------------ |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | đọc có xác thực và thao tác hạ cấp (step-down) của quản trị viên |

Cùng với supervisor lõi:

| Tệp | Id dịch vụ | Phương thức | Cổng vai trò |
| ---- | ---------- | ----------- | ------------ |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | hỗn hợp — xem [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon cung cấp facade metrics được bảo vệ theo vai trò và import dịch vụ kiểm tra sức khỏe Titan:

| Tệp | Id dịch vụ | Phương thức | Cổng vai trò |
| ---- | ---------- | ----------- | ------------ |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/control-plane đọc (bao gồm `getStorageStatus`); operator/control-plane `flush`; admin `cleanup` và `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` và `ready` công khai, 5 phương thức chi tiết yêu cầu quyền đọc control-plane |

`OmnitronMetrics` yêu cầu cấp phép cho mọi phương thức. Sử dụng `omnitron doctor` để kiểm tra những phương thức chẩn đoán nào mà một daemon cụ thể đang mở cho kết nối chưa xác thực. Công cụ này báo cáo mức độ phơi bày quan sát được dưới dạng `auth.anonymous-surface`.

## Quy ước đặt tên {#naming-convention}

Hầu hết các id dịch vụ sử dụng dạng PascalCase `Omnitron<Subsystem>` và không có
hậu tố phiên bản. `Health@1.0.0` là ngoại lệ, và nó sẽ không
được đổi tên: id này là dạng có phiên bản riêng của Netron, được khai báo bởi
`@omnitron-dev/titan-health` cho mọi ứng dụng import
module này, vì vậy omnitron không có quyền thay đổi. Hãy truy vấn dịch vụ này kèm theo đầy đủ hậu tố.

## Danh sách `availableServices` bao gồm những gì {#what-availableservices-lists}

Khi một `query_interface` thất bại, daemon sẽ ghi log các id mà nó hiện có.
Danh sách đó là một **tập cha (superset)** của trang này: các ứng dụng được quản lý đăng ký
dịch vụ riêng của chúng vào cùng registry Netron. Một ứng dụng có thể
đăng ký `TransformWorker` bên cạnh các dịch vụ của chính daemon.
Một tên xuất hiện trong danh sách đó không phải là bằng chứng cho thấy đó là dịch vụ của daemon, và việc nó vắng mặt
khỏi trang này cũng không phải là bằng chứng của sự thiếu sót.

Truy vấn các dịch vụ thông qua cơ chế interface tiêu chuẩn của Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI và webapp thực hiện chính xác điều này ở tầng bên dưới. Các client
interface có định kiểu cho những dịch vụ daemon được phát hành từ
`@omnitron-dev/omnitron/dto/services` (bao gồm `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`,
và các interface khác); các dịch vụ IPC nội bộ riêng tư giữa daemon/guardian trên các
Unix socket cục bộ chuyên dụng (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) không được mở trên bus daemon công khai.

## Tóm tắt theo từng dịch vụ {#per-service-summary}

Mỗi mục con liệt kê các phương thức bạn có thể gọi trực tiếp. Để xem đầy đủ kiểu tham số và kiểu trả về, hãy tham khảo `src/services/<name>.rpc-service.ts` và các kiểu trong `src/shared/dto/` mà tệp đó import.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Quy tắc cảnh báo + gửi thông báo cho các ngưỡng do người vận hành định nghĩa (chỉ số vượt giá trị, ứng dụng sập N lần, v.v.).

| Phương thức | Tác dụng |
| ------ | ------ |
| `getRules()` | Tất cả quy tắc cảnh báo |
| `createRule(...)` | Định nghĩa một quy tắc mới |
| `updateRule({id, expectedRevision?, ...})` | Cập nhật một phần quy tắc (`expectedRevision` tùy chọn giúp bảo vệ khi chỉnh sửa đồng thời) |
| `deleteRule({id, expectedRevision?})` | Xóa một quy tắc (`AlertRuleTarget` với `expectedRevision` tùy chọn) |
| `getEvents({ruleId?, status?, limit?})` | Các sự kiện cảnh báo đã kích hoạt |
| `acknowledgeAlert({alertId})` | Đánh dấu đã xác nhận (người xác nhận được suy ra từ phiên đã xác thực) |
| `getActiveAlerts({limit?, inboxFor?})` | Các cảnh báo đang kích hoạt, chưa được xử lý (truyền `inboxFor` để chiếu trạng thái đã đọc theo từng người dùng) |
| `markNotificationsRead({inboxFor, ids})` | Lưu trạng thái đã đọc trong hộp thư cảnh báo theo từng người dùng (`viewer`+) |
| `getSummary()` | Số lượng tổng hợp (đang mở / đã xác nhận / đã xử lý) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Xác thực người dùng, quản lý phiên, cấp phát JWT.

| Phương thức | Tác dụng |
| ------ | ------ |
| `signIn(credentials)` | Bắt đầu một phiên; trả về JWT + mã phiên |
| `validateToken({token})` | Xác minh một JWT; trả về các claim |
| `validateSession({sessionId})` | Xác minh một mã phiên |
| `refreshSession({sessionId})` | Gia hạn thời hạn phiên |
| `signOut({sessionId})` | Hủy phiên |
| `getActiveSessions()` | Liệt kê các phiên đang hoạt động của chính người gọi |
| `changePassword({oldPassword, newPassword})` | Tự đổi mật khẩu |

`signIn`, `validateToken`, `validateSession`, `refreshSession` và `signOut` đều là `allowAnonymous` (mã phiên / token chính là thông tin xác thực). `getActiveSessions` và `changePassword` là `@Public({ auth: true })` — mọi người gọi đã xác thực đều có thể gọi để thao tác trên chính danh tính của mình (không giới hạn bởi quyền admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Sao lưu, khôi phục và lập lịch cơ sở dữ liệu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Sao lưu một lần cho một cơ sở dữ liệu |
| `createArtifactBackup({project, stack, kind, bucket?})` | Chụp bản sao `storage-objects` (chỉ định bucket) hoặc `tor-keys` của một stack |
| `createAllBackups(...)` | Sao lưu mọi cơ sở dữ liệu đã đăng ký |
| `createFullBackup(...)` | Sao lưu toàn bộ bao gồm cả trạng thái ngoài cơ sở dữ liệu |
| `listBackups({database?})` | Liệt kê các bản sao lưu hiện có |
| `restoreBackup({backupId, operationId?})` | Khôi phục từ một bản sao lưu |
| `deleteBackup({backupId})` | Xóa một tệp sao lưu |
| `setSchedule({database, cron})` | Cấu hình sao lưu định kỳ |
| `getSchedule({database})` | Đọc lịch trình hiện tại |
| `listSchedules()` | Mọi lịch trình đã cấu hình |
| `getBackupStatus()` | Hạn mức truyền tải cơ sở dữ liệu hiệu lực, kết quả lịch trình, các lần chạy tiếp theo và phạm vi bao phủ stack |
| `removeSchedule({database})` | Xóa một lịch trình |
| `listOperations()` | Biên nhận thao tác sao lưu và khôi phục đang chờ xử lý, bao gồm các bản sao lưu không xác định đã được xem xét |
| `getOperation({id})` | Đọc biên nhận thao tác được lưu giữ, hoặc `null` khi không có |
| `cancelOperation({id, revision})` | Yêu cầu hủy đúng phiên bản thao tác đã được xem xét |
| `reconcileOperation({id, revision})` | Kiểm tra bằng chứng thực thi được lưu giữ sau khi backend mất quyền sở hữu; không bao giờ chạy lại tác vụ |
| `acknowledgeUnknownBackup({id, revision, reason})` | Ghi nhận quyết định của quản trị viên cho phép tạo bản sao lưu mới trong khi vẫn giữ nguyên kết quả không xác định và hạn chế khôi phục; có từ phiên bản 0.4.13 |

Được điều khiển bởi các lệnh `omnitron backup`. Các thao tác đọc (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) yêu cầu quyền `viewer`; mọi thao tác thay đổi trạng thái đều yêu cầu `admin`.

Một ID thao tác định danh một lần thử; việc dùng lại ID đó sẽ không thực thi lại bản sao lưu hoặc khôi phục. Hãy đọc biên nhận mới nhất trước khi hủy hoặc đối soát: phiên bản đã thay đổi sẽ bị từ chối. Thao tác hủy có thể trả về `cancelling` hoặc `unknown` trong khi việc hoàn tất chưa được xác nhận, và không hoàn tác các ghi dữ liệu vào cơ sở dữ liệu đã được áp dụng bởi quá trình khôi phục. Quá trình đối soát quan sát tài nguyên thực thi đã được ghi nhận; nó không thể suy đoán thành công từ một tiến trình bị thiếu hoặc chạy lại một thao tác chưa được xác nhận. Việc xem xét của quản trị viên ghi nhận tác nhân đã xác thực và đúng phiên bản; nó không chứng nhận tệp lưu trữ hay dừng bộ thực thi. Xem [xem xét bản sao lưu không xác định](./cli.md#backup-unknown-review) để biết quy trình tiếp nhận trực tuyến/ngoại tuyến và yêu cầu runtime tương thích.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Truy cập tương thích tới các bản ghi thao tác theo từng ứng dụng cũ.

| Phương thức | Tác dụng |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Từ chối: hãy sử dụng quy trình triển khai release/stack |
| `rollback({app, deployedBy?})` | Từ chối trước khi thực hiện bất kỳ thay đổi nào; hãy chọn release trước đó thông qua quy trình stack |
| `getHistory({app?, limit?})` | Các bản ghi thao tác cũ được lưu giữ; các nhãn không phải là bằng chứng artifact |
| `listDeployableApps()` | Danh sách rỗng: không có trình thực thi artifact theo từng ứng dụng nào được cài đặt |

Các nhãn chiến lược lịch sử được giữ lại dưới dạng yêu cầu đã ghi nhận, không phải bằng chứng về một đợt triển khai đã được thực thi.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Khám phá các mục tiêu do Omnitron quản lý trên Docker và SSH.

| Phương thức | Tác dụng |
| ------ | ------ |
| `discoverContainers()` | Quét Docker cục bộ |
| `discoverNodes({hosts})` | Quét SSH các máy chủ được chỉ định |
| `scanAll()` | Quét kết hợp |

Được sử dụng bởi `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus sự kiện liên tiến trình qua Netron. Ứng dụng web đăng ký tại đây để nhận cập nhật UI trực tiếp.

| Phương thức | Tác dụng |
| ------ | ------ |
| `subscribe({channels, ...})` | Đăng ký một subscriber; trả về `subscriberId` |
| `unsubscribe()` | Hủy đăng ký thuộc quyền sở hữu của kết nối đang gọi |
| `getStats()` | Số lượng subscriber |

Cả ba phương thức đều cho phép người xem (viewer). Việc phát sự kiện diễn ra nội bộ trong daemon.

Các hằng số kênh định kiểu và payload sự kiện được xuất từ `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — bao gồm `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, cùng với các kiểu `DaemonEvent<T>` và `EventChannel`):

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

Các thao tác cụm liên node: đăng ký node, rút tải (drain), thiết lập vai trò.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listNodes()` | Tất cả các node đã đăng ký |
| `getNode({nodeId})` | Kiểm tra một node |
| `getSummary()` | Tổng hợp trạng thái sức khỏe / số lượng |
| `registerNode(registration)` | Thêm một node vào cụm |
| `removeNode({nodeId})` | Gỡ bỏ |
| `setRole({nodeId, role})` | Nâng cấp / hạ cấp vai trò của một node |
| `drainNode({nodeId})` | Đặt trạng thái tạm ngưng phân bổ endpoint (`{ success, drainRevision }`); các tiến trình đang chạy vẫn hoạt động |
| `resumeNode({nodeId, drainRevision})` | Gỡ trạng thái tạm ngưng phân bổ khi node có heartbeat mới (`<= 30s`) và `drainRevision` khớp (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Gỡ trạng thái tạm ngưng phân bổ trên một node ngoại tuyến và đánh dấu node đó là ngoại tuyến (`admin`) |

Các thao tác đọc (`listNodes`, `getNode`, `getSummary`) yêu cầu quyền `viewer`; cập nhật danh mục và tạm ngưng phân bổ (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) yêu cầu quyền `operator`; `releaseOfflineNode` yêu cầu `admin`. Bộ lập lịch ghi nhận trạng thái hoạt động cục bộ đối chiếu với bản đăng ký của chính nó.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Kiểm tra sức khỏe chủ động — chạy các kiểm tra HTTP / TCP / DB theo yêu cầu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `checkApp({appName, port?})` | Kiểm tra một ứng dụng |
| `checkApps()` | Kiểm tra mọi ứng dụng |
| `checkInfrastructure()` | Kiểm tra Postgres / Redis / v.v. |
| `checkAll()` | Báo cáo sức khỏe toàn nền tảng |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Danh mục hạ tầng đã cấp phát, điều khiển container và ingress thuộc quyền sở hữu của máy chủ.

| Phương thức | Tác dụng |
| ------ | ------ |
| `getState()` | Toàn bộ trạng thái hạ tầng (container, biến môi trường, mạng) |
| `listContainers({owner?}?)` | Tất cả các container được quản lý (tùy chọn lọc theo `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Máy chủ / cổng / thông tin xác thực đã phân giải cho một dịch vụ logic |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Xem phần cuối log của một container |
| `startContainer({container, expectedContainerId?})` | Khởi động một container được quản lý (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Dừng một container được quản lý (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Xóa một container được quản lý (`ManagedContainerTarget`) |
| `reviewStack` | Kiểm tra hạ tầng của một stack hiện có để bảo toàn mà không đối soát lại |
| `provisionStack` / `inspectHostServices` | Đối soát hoặc kiểm tra hạ tầng trên máy chủ đang thực thi |
| `observeHostStartup` | Thăm dò các unit máy chủ được chọn mà không đọc dòng lệnh, log hoặc thông tin xác thực |
| `selectGatewayModule` | Xác minh và chọn mô-đun Lua đã được xem xét trên một gateway được giữ lại dưới điểm dừng phía nhận |
| `configureHostIngress` / `getHostIngress` | Cấu hình quyền sở hữu ingress hoặc đọc trạng thái đã cấu hình/đã quan sát |
| `checkHostIngress` / `validateHostIngress` | Kiểm tra thay đổi được đề xuất và xác thực đầu vào công bố |
| `applyHostIngress` / `removeHostIngress` | Công bố hoặc gỡ bỏ ingress của một chủ sở hữu kèm kiểm tra generation |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Khôi phục chủ sở hữu hoặc hoàn tác việc tiếp quản bằng generation kỳ vọng |
| `recoverHostIngress` | Khôi phục một lần công bố ingress bị gián đoạn |
| `observeStorage` / `storageActivity` | Đọc mức dự phòng lưu trữ cục bộ, giới hạn mount và các đặt chỗ lô lưu trữ đang hoạt động/tạm dừng (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Kiểm tra, đặt trước, gửi và tất toán các ticket lô lưu trữ có giới hạn của controller (`CONTROL_PLANE_ROLES`); hỗ trợ `observedSettlement: true` trên `StorageBatch`/`StorageReservation` và tất toán mới sau khi ghi qua `settleStorage({ ticket, outcome, snapshot? })` |

Người xem (viewer) có thể đọc danh mục và log. Khởi động, dừng và xóa container yêu cầu operator hoặc quản trị viên. Thông tin kết nối, cấp phát, kiểm tra máy chủ và chọn gateway cho phép operator, quản trị viên và các máy đã xác thực. Cấu hình ingress, hoàn tác tiếp quản và khôi phục yêu cầu `admin` hoặc `service_role`. Một thông tin xác thực dịch vụ chỉ cấp quyền cho các phương thức cho phép nó.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Tích hợp Kubernetes.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Liệt kê các pod |
| `getPod({name, namespace?})` | Lấy thông tin một pod |
| `deletePod({name, namespace?})` | Xóa pod |
| `getPodLogs({name, namespace?, tail?})` | Xem log gần nhất (tail) |
| `listDeployments({namespace?})` | Liệt kê các deployment |
| `scaleDeployment({name, replicas, namespace?})` | Thay đổi quy mô (scale) |
| `restartDeployment({name, namespace?})` | Khởi động lại cuốn chiếu (rolling restart) |
| `listServices({namespace?})` | Liệt kê các service |
| `execInPod({pod, command, namespace?})` | Chạy lệnh bên trong pod |

Được điều khiển bởi `omnitron k8s ...`. Mọi phương thức đều yêu cầu quyền `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Truy vấn và truyền luồng (streaming) log.

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc log |
| `getLogStats()` | Thống kê dung lượng log và xoay vòng (rotation) theo từng ứng dụng |
| `getIngestionStats()` | Tổng số lượng đã thu nạp / bị loại bỏ và độ sâu bộ đệm |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | `tail` mục gần nhất, theo thứ tự cũ nhất trước (mặc định 100) |
| `readLocalLaunchLogs({app, ...})` | Đọc các tệp stdout/stderr khởi chạy cục bộ (`service_role`) |

`omnitron logs` gọi `queryLogs` hoặc `streamLogs`. Lưu ý rằng bộ lọc toàn văn (full-text filter) là `search`, không phải `grep`, và `streamLogs` hoạt động theo cơ chế thăm dò (poll) — nó trả về một trang kết thúc tại thời điểm hiện tại, chứ không giữ mở một kết nối đăng ký (subscription).

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Sử dụng `OmnitronNodes` để kiểm tra một máy đã đăng ký, xem xét lịch sử tình trạng (health) hoặc quản lý phần mềm của máy đó. Xem [Phân phối và khôi phục Linux](./cluster.md#linux-system-delivery) để biết trình tự các thao tác.

| Nhóm phương thức | Các phương thức |
| --------------- | ------- |
| Kiểm kê (Inventory) | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kiểm tra (Checks) | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Lịch sử | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Khác | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon từ xa | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh và đo lường từ xa (telemetry) | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Sửa chữa lịch sử (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Thao tác bundle | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Diễn tập phân phối cảnh báo](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Khôi phục stage thụ động | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Phân phối và kích hoạt hệ thống | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Nâng cấp | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Triển khai (rollout) backend được quản lý | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Bao gồm cơ chế thanh thời gian hoạt động (uptime-bar) mà ứng dụng web sử dụng để vẽ các thanh trạng thái sẵn sàng màu xanh lá/vàng/đỏ.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Tự động hóa Xec và shell, được dùng chung bởi Console, CLI và MCP cục bộ. Từ Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` và các ID lượt chạy ổn định do phía gọi tạo đều dùng chung một hợp đồng thực thi bền vững (durable execution contract). Tất cả các phương thức đều yêu cầu quyền `admin`; phiên làm việc của người dùng sẽ được xác thực lại tại ranh giới dịch vụ. Các thao tác đột biến (mutation) phải ghi lại ý định kiểm toán (audit intent) trước khi có hiệu lực.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createPipeline(definition)` | Định nghĩa một pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Thay thế có điều kiện định nghĩa đã được rà soát, giữ nguyên ID và lịch sử chạy của nó |
| `getPipeline({id, workspace?})` | Đọc một pipeline, bản sửa đổi (revision) và khả năng cập nhật có điều kiện của nó |
| `listPipelines(query?)` | Liệt kê các định nghĩa đã đăng ký (tùy chọn truy vấn phân trang/lọc) |
| `listWorkspace({project, stack?, limit?})` | Trả về các định nghĩa và tóm tắt lịch sử chạy cho workspace đã chọn. Các định nghĩa sử dụng đích hiện tại của chúng và các lượt chạy sử dụng đích được ghi nhận tại thời điểm tiếp nhận (admission). |
| `deletePipeline({id})` | Xóa bỏ một pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Lưu trữ bền vững một yêu cầu ổn định mà không thực thi nó |
| `startRun({runId, expectedDigest, params?})` | Nhận thực thi yêu cầu đã được rà soát một lần duy nhất, hoặc khôi phục biên nhận hiện có của nó |
| `resumeRun({runId, expectedDigest, params?})` | Tiếp tục điểm kiểm tra (checkpoint) đã được rà soát, bảo toàn phần công việc đã hoàn thành và chặn các tác dụng không chắc chắn |
| `reconcileRun({runId})` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối lại, giữ nguyên trạng thái hội tụ của đích hoặc kết quả chưa xác định |
| `executePipeline({runId, id, expectedRevision, params?})` | Chuẩn bị và bắt đầu thông qua cùng một hợp đồng ID lượt chạy ổn định |
| `cancelRun({runId})` | Yêu cầu hủy và chờ tiến trình thực thi thuộc quyền sở hữu kết thúc |
| `getRunStatus({runId})` | Một lượt chạy kèm đầu ra theo từng bước và thông tin chẩn đoán có giới hạn dung lượng |
| `listRuns({pipelineId?, limit?})` | Các tóm tắt lịch sử có giới hạn; loại trừ đầu ra từng bước và tham số |
| `inspectPhysicalRestore({project, stack, ...})` | Kiểm tra buổi diễn tập khôi phục PostgreSQL vật lý và các bằng chứng được ghi nhận |

Xem [Tự động hóa Xec](./automation.md) để biết các giới hạn thực thi, rà soát bản sửa đổi, hủy bỏ và khôi phục lỗi. Một bước `kind: "release"` mang theo `PipelineReleaseTarget`: project đã đăng ký, stack, app, định danh tạo tác nguồn (producer artifact identity) và điểm đầu vào đã biên dịch tương đối theo gói (package-relative compiled entry). Chủ sở hữu thường trú đã được xác minh (verified resident owner) sẽ cung cấp tệp thực thi. Các bản ghi `PipelineReleaseExecution` theo từng lần thử giữ cho bằng chứng cài đặt và chủ sở hữu quan sát được tách biệt khỏi định nghĩa đã lưu. Xem [các bước phát hành được ghim](./automation.md#execute-a-pinned-release). Một tiến trình con không phải là sandbox cho mã agent không đáng tin cậy.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` chỉ dành cho `admin`: thao tác này thu thập các khai báo bootstrap trong các tiến trình con có giới hạn tài nguyên và lưu lại snapshot thành công gần nhất.
Thao tác trả về `refreshed` và danh sách `failures` theo từng ứng dụng, đồng thời giữ nguyên metadata trước đó nếu thất bại. Các phương thức `getTopology` và `getTopologyWorkspace` ở quyền `viewer` báo cáo nguồn khai báo, thời điểm thu thập và các cảnh báo về độ phủ mà không cần import mã bootstrap. Xem [mức độ bao phủ khai báo](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` là một thao tác tường minh ở quyền `viewer`. Thao tác này so sánh mã băm và số byte của tệp lưu trữ được giữ lại với danh mục bản phát hành, báo cáo các điểm vào (entry point) đã cài đặt bị chỉnh sửa cùng metadata bản dựng framework, và không bao giờ tạo biên nhận khởi chạy. Phía node tương ứng là `OmnitronDaemon.inspectInstalledArtifacts({ names })`, chấp nhận các khóa kiểm kê owner chuẩn tắc và cho phép người đọc là con người cũng như các danh tính dịch vụ cụm đã xác thực. Cả hai đều ở chế độ chỉ đọc, có giới hạn phạm vi và không nằm trong chu trình polling trạng thái. Xem [bằng chứng bản phát hành](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` là một thao tác ở quyền `viewer`. Thao tác này trả về các kiểm tra điều kiện tiên quyết có dấu thời gian, các thay đổi dự kiến và phạm vi chưa được xác minh một cách tường minh mà không thực hiện cấp phát hạ tầng hay import bootstrap của ứng dụng. Các tên cấu hình đã nhập được phân giải về cùng phạm vi runtime như khi Start; báo cáo vẫn giữ lại tên dự án và stack công khai. Các luồng đọc đồng thời sẽ dùng chung một phiên kiểm tra đang chạy. Xem [kiểm tra sẵn sàng trước khi khởi động](./console.md#stacks).

Registry của dự án và stack cung cấp các kiểm tra bản phát hành, thao tác tài khoản, quyền sở hữu hạ tầng và biên nhận vòng đời theo từng node.

| Nhóm phương thức | Các phương thức |
| --------------- | ------- |
| Dự án | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Ứng dụng và topology dự án | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace mục tiêu | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Kiểm kê stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Vòng đời | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Quyền sở hữu hạ tầng | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Cấu hình host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Tài khoản stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Dừng và khôi phục phía node nhận | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Định tuyến và bàn giao phía node nhận | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Phân bổ vị trí | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Chuẩn bị bản phát hành | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Di trú và phục hồi | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Triển khai | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` và `migrateRelease` (chỉ dành cho `admin`) xem xét và chạy các migration bản phát hành cục bộ đã chuẩn bị trên các binding PostgreSQL được giữ lại cùng sổ cái theo từng chương trình (bị từ chối bởi `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (chỉ dành cho `admin`) gắn bộ đếm lần thử dùng một lần trên controller cho việc điều phối bản phát hành có thể tiếp tục lại, và `checkRelease`/`deployReviewedRelease` chấp nhận `applicationChange` (`{ add }` hoặc `{ returnOf }`) dưới `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
chỉ dành cho `admin`. Khi không có `review`, phương thức này xem trước quá trình tải lại gateway trên cây làm việc cục bộ cho một thay đổi `lua/*.lua` duy nhất giữa hai commit Git 40 ký tự khác nhau trên bản checkout được mount và container được giữ lại (`operation: 'reload'` hoặc `'adopt'`). Truyền `retainedStop` (UUID v4 viết thường của thao tác dừng `--keep-infrastructure` đã hoàn tất hiện tại trên một stack cục bộ đang tắt) sẽ xem xét gateway của checkout nguội mà không khởi chạy ứng dụng (`savedStart: null`, `launch: 'separate-review-required'`). Truyền digest `review` SHA-256 64 ký tự được trả về sẽ áp dụng chính xác chuyển đổi đó và ghi nhật ký kiểm toán `project.infrastructure.reload-gateway` (bao gồm `retainedStop` nếu có) mà không ghi lại đường dẫn cục bộ, nội dung tệp hay quan sát từ worker.

`reviewGatewayPreparation` và `retryPublishedApplications` (cả hai chỉ dành cho `admin`) điều phối việc phục hồi có rà soát sau khi một lượt tải lên gateway trực tiếp bị từ chối.
`reviewGatewayPreparation` xác minh cả hai cây ứng dụng đã cài đặt, selector trực tiếp, generation đang phục vụ và bằng chứng từ chối dưới một host lease, trả về `{ gatewayReview }`. Truyền `gatewayReview` vào `retryPublishedApplications` sẽ thực hiện một lần thử lại chỉ dành cho tài nguyên tĩnh mà không cài đặt lại ứng dụng, không thay đổi selector hay tải lại gateway.

`updateProject({ name, path })` thay đổi vị trí đã đăng ký trong khi vẫn giữ nguyên tên dự án, lịch sử đăng ký, thiết lập stack đã bật và namespace của workspace. Tên cơ sở của thư mục (basename) không phải là yêu cầu đổi tên. Hãy dừng các stack đang chạy hoặc đang khởi động trước khi di chuyển dự án sang một thư mục bản phát hành khác. Cấu hình sẽ được tải lại từ đường dẫn mới trong lần khởi động tiếp theo. Nếu đường dẫn bị từ chối, thông tin đăng ký vẫn được giữ nguyên. Hãy sử dụng thư mục bản phát hành bất biến cho các lần cập nhật; nếu không, một symlink `current` có thể thay đổi sẽ khiến định nghĩa tiến trình và danh tính gói đã cài đặt không khớp nhau.

Phân quyền: toàn bộ các thao tác đọc (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) yêu cầu quyền `viewer`; `startStack`, `stopStack` và `resumeInstalledStack` yêu cầu `operator`; các thao tác CRUD dự án (`addProject`, `updateProject`, `removeProject`) và CRUD stack (`createStack`, `deleteStack`) yêu cầu `admin`. Các thao tác thay đổi mục tiêu (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) cũng yêu cầu `admin`. Chúng lưu trữ ý định mục tiêu, không phải cấu hình triển khai có thể thực thi. Xem [hợp đồng workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` và `stopStack({ project, stack, review?, keepInfrastructure? })` dùng chung cùng một chế độ boolean nghiêm ngặt. Nếu bỏ qua hoặc đặt là `false`, các container của stack sẽ bị xóa sau khi ứng dụng dừng; nếu là `true`, các container đó và quyền sở hữu của chúng được giữ lại. Chuỗi, số và `null` đều không hợp lệ. Chế độ này là một phần của digest rà soát, kế hoạch node và giấy phép cụm đã ký; việc chuyển đổi nó sẽ làm vô hiệu hóa bản rà soát. Một biên nhận giữ lại đã xác nhận sẽ ghi nhận `keepInfrastructure: true`, `keptContainers` và danh sách `removedContainers` rỗng. Trường công khai `stopOperation.keepInfrastructure` giữ nguyên chế độ đã chọn xuyên suốt các lần tải lại trang và backend. Việc giữ lại vẫn bảo toàn lựa chọn bản phát hành nhưng tắt tính năng tự động khởi động ứng dụng, giống như một lần dừng hoàn toàn. Thao tác này không bổ sung đường dẫn thực thi chỉ dành cho quản trị viên hay cấp quyền thay đổi cho `viewer`.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Thao tác CRUD secret được mã hóa.

| Phương thức | Tác dụng |
| ------ | ------ |
| `get({key})` | Giải mã và đọc một secret |
| `set({key, value})` | Mã hóa và lưu trữ |
| `delete({key})` | Xóa |
| `list()` | Liệt kê các khóa (ẩn giá trị) |
| `generate({key, bytes?, encoding?})` | Tạo và lưu trữ một secret ngẫu nhiên mà không trả về bản rõ |
| `copy({from, to})` | Sao chép một secret giữa các khóa vault mà không để lộ bản rõ |

Luôn được kiểm soát bởi vai trò `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Đồng bộ hóa trạng thái liên daemon (giữa dịch vụ với dịch vụ, dùng trong chế độ cluster).

| Phương thức | Tác dụng |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Kéo dữ liệu đồng bộ đang chờ |
| `issueAlertDrill()` | Đưa một sự cố kiểm thử có đánh dấu vào hàng đợi trên worker cho controller đã xác thực |
| `inspectAlertDrill(ticket)` | Đọc bằng chứng phía worker cho ticket gốc. Cả hai phương thức diễn tập đều yêu cầu `service_role`. |
| `ackDrained({ids, receipt?})` | Xác nhận những dữ liệu mà bên gọi đã tiếp nhận bền vững |
| `getSyncStatus()` | Trạng thái đồng bộ hiện tại |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Đọc một trang giới hạn các số liệu lịch sử được giữ lại; yêu cầu quyền `admin` hoặc danh tính dịch vụ |
| `acknowledgeReconciliation({proofs})` | Đối soát bằng chứng được giữ lại dựa trên các bằng chứng cơ sở dữ liệu gắn với payload (chỉ dành cho danh tính dịch vụ) |

`drainBuffer` và `readUnverifiedMetrics` chấp nhận quản trị viên và các máy đã xác thực. Chỉ `service_role` mới có thể xác nhận một lô đã rút (drained batch) hoặc đối soát bằng chứng lịch sử. Quản trị viên kiểm tra và sửa chữa bản ghi thông qua `OmnitronNodes.reconcileNodeMetrics` trên controller. Kiểm tra là hành vi mặc định. Truyền `restore: true` để sửa chữa. Controller gắn từng lô với kết nối node đã xác thực của nó. Tất cả các vai trò đọc trên Console và máy đã xác thực đều có thể gọi `getSyncStatus`.

Quá trình sao chép (replication) trong môi trường production sử dụng kết nối mesh đã xác thực của master để kéo các lô `drainBuffer` từ từng slave. Master tiếp nhận một lô trước khi gọi `ackDrained`; các mục đang chờ vẫn sẵn sàng để thử lại cho đến khi được xác nhận. Các mục bị từ chối vẫn ở trạng thái chờ. Các mục bị loại bỏ vĩnh viễn sẽ được ghi log lỗi và xác nhận một cách tường minh.

Hãy kiểm tra các mục đang chờ, lần xác nhận gần nhất, khả năng kết nối tới node và nhật ký mesh khi chẩn đoán quá trình sao chép. Một chỉ số không đọc được đồng nghĩa với trạng thái chưa xác định, chứ không phải hàng đợi tồn đọng rỗng.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Kiểm kê tài nguyên host.

| Phương thức | Tác dụng |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU, bộ nhớ, các điểm gắn kết (mount), giao diện mạng ngoài, container và daemon đang chạy trên host. Một lượt đọc mới sẽ chờ một phiên thu thập dùng chung khi snapshot trong bộ nhớ đệm đã cũ; truyền `{ fresh: true, section: 'disks' }` để lấy `DiskSnapshot` gọn nhẹ. |

Ứng dụng web sử dụng phương thức này cho thẻ thông tin host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Phương thức | Vai trò | Tác dụng |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Thống kê chuyển tiếp (relay) cho các trình đọc được ủy quyền và máy ngang hàng trên master |
| `previewReset({ scope })` | `admin` | Xem trước kích thước các bảng bị ảnh hưởng (`TelemetryResetPreview`) và cấp một UUID xác nhận dùng một lần có hiệu lực trong 2 phút |
| `resetHistory({ scope, review })` | `admin` | Xác minh mã xác nhận đã gắn kết, cắt ngắn (truncate) các bảng đã chọn và commit biên nhận kiểm toán `telemetry.reset` trong một transaction (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Tra cứu `TelemetryResetResult` đã commit (hoặc `null`) sau khi bị mất phản hồi xác nhận |

Các worker sử dụng giao thức `OmnitronSync` đã xác thực để sao chép log và
metric; một controller sẽ xác nhận dữ liệu đã được commit (xem
[bằng chứng sao chép](./cluster.md)).

Các thao tác đặt lại yêu cầu một controller PostgreSQL có bật lưu trữ kiểm toán
(các worker/slave và daemon chỉ dùng SQLite sẽ từ chối chúng). Mỗi mã xác nhận
được gắn kết với `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`)
của người gọi và danh tính cơ sở dữ liệu/bảng (`oid` và `pg_relation_filenode`),
hết hạn sau 120 giây và được tiêu thụ trước khi quá trình thực thi cơ sở dữ liệu bắt đầu.

Các DTO dùng chung và runtime type guard được export từ
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` và `isTelemetryResetResult`.
Xem [`omnitron telemetry reset`](./cli.md#telemetry-reset) và
[Đặt lại lịch sử telemetry](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Các controller, worker và daemon độc lập báo cáo trạng thái tham gia của chúng. Một controller đã đăng ký còn báo cáo thêm lease PostgreSQL của mình.

| Phương thức | Tác dụng |
| --- | --- |
| `getClusterState()` | Quyền hạn, lý do, epoch bền vững, độ mới của lease, leader quan sát được và số lượng peer |
| `stepDown()` | Hạ cấp cục bộ và giải phóng epoch của controller này |
| `isLeader()` | Liệu node này có đang nắm giữ một lease mới đã được xác nhận hay không |

Tất cả các thao tác đọc đều yêu cầu quyền viewer/operator/admin hoặc danh tính dịch vụ control-plane.
Thao tác step-down yêu cầu quyền quản trị viên. Các phương thức
bỏ phiếu và heartbeat ẩn danh trước đây đã bị loại bỏ. Một quan sát về lease
không phải là rào chắn (fence) cho các tác động từ xa; xem [điều phối cụm](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Thu thập + truy vấn trace phân tán.

| Phương thức | Tác dụng |
| ------ | ------ |
| `ingestSpan(span)` | Đẩy một span đơn lẻ |
| `ingestBatch({spans})` | Đẩy nhiều span cùng lúc |
| `getTrace({traceId})` | Lấy một trace |
| `queryTraces(filter)` | Lọc theo service / operation / thời lượng / tag / khoảng thời gian |
| `getServiceMap()` | Cấu trúc liên kết lời gọi dịch vụ được suy xuất |

## Tóm tắt vai trò xác thực {#auth-role-recap}

| Vai trò     | Thành viên                         | Quyền hạn điển hình |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Kiểm tra chỉ đọc |
| `operator`  | `operator`, `admin`                | Vòng đời + mở rộng quy mô (scale) |
| `admin`     | chỉ `admin`                        | Thực thi tùy ý, tự động hóa, SSH, tắt máy, secret, thay đổi vai trò |
| ẩn danh     | bất kỳ ai có quyền truy cập socket | `ping` và các endpoint đăng nhập/phiên công khai |

Các phương thức trên cùng một dịch vụ có thể có vai trò khác nhau:
- `OmnitronAuth.signIn` là ẩn danh;
  `OmnitronAuth.getActiveSessions` yêu cầu bất kỳ người gọi nào đã xác thực
  (`@Public({ auth: true })`), hoạt động trên chính danh tính của người gọi
  — không giới hạn riêng cho admin.
- `OmnitronProject.listProjects` yêu cầu viewer;
  `OmnitronProject.startStack` yêu cầu operator; `OmnitronProject.deleteStack`
  yêu cầu admin.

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

Đoạn mã tương tự cũng hoạt động với daemon từ xa bằng cách thay đổi URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` cũng export các
hàm trợ giúp control-plane dùng chung bao gồm `isLostRpcAcknowledgement` (phân biệt
mất gói truyền tải mơ hồ với việc từ chối RPC đã được xác nhận), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` và
`projectStarterOptions`.

### Khai báo bootstrap chỉ xử lý request — `defineRequestOnly` {#define-request-only}

Khi một artifact bootstrap đã niêm phong (sealed) phải tiếp nhận request trên một độ lệch cổng (port offset) đã dịch chuyển
trong khi trì hoãn các tác vụ nền có tác dụng phụ cho đến khi được xác minh tường minh,
hãy export định nghĩa của nó bằng `defineRequestOnly(input, spec)` từ
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Hàm này
lọc bỏ các module chỉ chạy nền không có cổng lắng nghe hoặc topology công khai,
áp dụng `spec.portOffset`, và niêm phong các lifecycle hook để các trình đọc metadata và
chủ sở hữu tiến trình thông thường không thể vô tình khởi chạy các worker đang bị trì hoãn.

## Các mô hình cần tránh (Anti-patterns) {#anti-patterns}

- **Gọi các phương thức thay đổi trạng thái qua TCP plane công khai mà không có
  RBAC.** Các phương thức cấp operator làm thay đổi trạng thái ứng dụng — chỉ mở ra
  đằng sau cơ chế xác thực phù hợp.
- **Các lời gọi chạy lâu trên RPC.** Một số phương thức (triển khai, khôi phục
  bản sao lưu) có thể chạy trong nhiều phút — hãy ưu tiên mô hình fire-and-forget
  (khởi chạy tác vụ; thăm dò trạng thái) thay vì giữ kết nối RPC kéo dài.
- **Gửi telemetry chưa xác thực tới daemon.** Các worker được quản lý giữ lại các mục sao chép trong outbox của chúng. Hãy giám sát quá trình phân phối thông qua node đã đăng ký và các biên nhận lưu trữ bền vững của nó.
- **Coi `OmnitronSync` là một public API.** Đây là cơ chế nội bộ giữa daemon với
  daemon. Cấu trúc của nó có thể thay đổi giữa các phiên bản phát hành mà không
  cần báo trước.

## Dịch vụ phát hành và kiểm toán {#release-and-audit-services}

`OmnitronRelease` cung cấp `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` và
`deployments`. Operator có thể sử dụng `previewTests` để kiểm tra danh sách bài kiểm thử được chọn tại
bản sửa đổi dự án được yêu cầu trước khi bắt đầu build. `prune` (chỉ dành cho admin) chấp nhận một
phạm vi `project` tùy chọn, bảo vệ các lựa chọn stack đang hoạt động (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, và bằng chứng của worker hoặc
consumer) cùng với lịch sử kiểm toán, từ chối `apply: true` cũ, và yêu cầu
chuỗi tóm tắt `review` hệ thập lục phân 64 ký tự do bản xem trước trả về trước khi xóa artifact. Quá trình thực thi build và trạng thái artifact tách biệt với lịch sử triển khai. Xem [Phát hành và xác minh](./releases.md) để biết quy trình làm việc.

`OmnitronAudit` cung cấp `available` và `list`, cả hai đều giới hạn cho quản trị viên.
Hãy kiểm tra tính khả dụng trước khi diễn giải một kết quả trống là bằng chứng cho thấy không có
thao tác nào diễn ra. Nhật ký kiểm toán (audit trail) ghi lại ai đã yêu cầu các thay đổi trên control-plane
và kết quả của chúng.

## Quản trị Console và SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Xem [Quyền truy cập Console](./access.md) để biết về transaction, kiểm toán và thu hồi quyền.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Xem [Không gian làm việc SSH](./terminal.md) để biết về quyền sở hữu, xác minh host và I/O nhị phân có giới hạn. Cả hai dịch vụ đều được đăng ký trên một master; chúng không phải là API quản lý người dùng của ứng dụng.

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

| Tệp | ID dịch vụ | Số phương thức | Giới hạn vai trò |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | danh tính dịch vụ mesh đã xác thực |

`OmnitronFiles` là API dành cho quản trị viên chỉ chạy trên master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Mỗi lời gọi đều xác thực lại quyền hạn của con người; các thao tác thay đổi dữ liệu và đọc nội dung đều yêu cầu mục đích kiểm toán (audit intent).

`OmnitronFileNode.invoke` chạy trên mỗi node và chỉ chấp nhận giao thức tệp định kiểu v1 cho các service peer trên control-plane đã xác thực. Nó triển khai quyền truy cập hệ điều hành, vùng đệm (staging) riêng tư và biên nhận ghi bền vững. Nó không phải là proxy RPC cho trình duyệt hay ứng dụng. Xem [Không gian làm việc tệp](./files.md).


Các thao tác dừng, tiếp tục, định tuyến và bàn giao phía bên nhận trong `OmnitronProject` chỉ chấp nhận thông tin xác thực máy đã được xác thực.
`stopStack` và `resumeInstalledStack` điều phối chúng thay mặt cho operator.
Các node xác minh quyền sở hữu và điều kiện tiếp nhận trước khi áp dụng tác động. Các biên nhận bền vững
của chúng luôn sẵn sàng cho controller truy xuất sau khi xảy ra gián đoạn truyền tải.

`OmnitronProject` cũng điều phối các bản di trú PostgreSQL bổ sung đã được xem xét
thông qua sáu phương thức (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), ủy quyền việc rào chắn trình ghi (writer fencing)
và lưu trữ bền vững kết quả cho dịch vụ Unix-socket cục bộ độc lập
`OmnitronPreservedDataOwner` của bên nhận (`serveMigrationDataOwner`
từ `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` còn cung cấp thêm
`markNotificationsRead` (và `inboxFor` trên `notifications`) cùng với
`OmnitronAlerts.markNotificationsRead` để đồng bộ hóa biên nhận đã đọc trong hộp thư đến
riêng tư qua Netron (`daemon.inbox_changed`). Các thao tác thay đổi container trên
`OmnitronInfra` chấp nhận `ManagedContainerTarget` (`expectedContainerId`) để một
hành động cũ không thể tác động lên một container đã được tạo lại. Xem
[Di trú PostgreSQL bổ sung đã được xem xét](./migrations.md#reviewed-additive-postgres-migrations).

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — dịch vụ `OmnitronDaemon` + mô hình xác thực
- [Kiến trúc](./architecture.md) — nơi các dịch vụ này hoạt động
- [CLI](./cli.md) — hầu hết các lệnh đều ánh xạ trực tiếp tới một phương thức tại đây
- [Console](./console.md) — ứng dụng web sử dụng cùng các dịch vụ này
