---
sidebar_position: 6
id: "vi/omnitron/services-reference"
slug: "/vi/docs/omnitron/services-reference"
title: "Tham chiếu service"
description: "Mọi RPC service được daemon cung cấp — tên, phương thức và vai trò."
locale: "vi"
canonicalId: "omnitron/services-reference"
canonicalSha256: "bca68d059464b655"
---

# Tham chiếu service {#services-reference}

Tra cứu service id và số lượng public method cho [mã nguồn đã được lập chỉ mục](../reference/api-index.mdx) bên dưới. Vai trò, giới hạn transport và các module được bật quyết định những lời gọi mà client có thể thực hiện. Quản trị viên cục bộ và peer đã đăng ký sử dụng các service khác nhau để xét duyệt việc truyền flow. [Xác thực daemon](./daemon.md#auth-flow)

Kiểm tra lại trang này từ thư mục gốc của repository website, thay thế đường dẫn mẫu
bằng bản checkout mã nguồn Omni bạn lấy riêng:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Lệnh kiểm tra sẽ đọc từng lớp service cùng các method `@Public` của riêng nó từ daemon và health service được import từ Titan, sau đó đối chiếu với bảng. Xem
[hướng dẫn checkout mã nguồn](../community/contributing.md#work-on-the-documentation).

## Mục lục nhanh {#quick-index}

| Tệp | Service id (Netron) | Số method | Quyền yêu cầu (điển hình) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | đọc control-plane (trạng thái); admin Unix cục bộ (địa chỉ điều khiển và công bố Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (quyền hiệu lực) + admin (tài khoản) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (đọc + biên nhận đã đọc của riêng mình) + operator (thay đổi dữ liệu) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | hỗn hợp (5 `allowAnonymous`; 2 đã xác thực) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (đọc) + admin (thay đổi dữ liệu) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (lịch sử) + operator (triển khai/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (đăng ký, hủy đăng ký, thống kê) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer đọc dữ liệu, operator quản lý inventory & giữ vị trí triển khai (`drainNode`/`resumeNode`), admin giải phóng node offline |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator xem trước đồ thị và gửi đề xuất room. Quản trị viên quản lý kích hoạt, phân phối và biên nhận đã đọc. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Quản trị viên chuẩn bị, mời, thu hồi, phân phối và kiểm tra biên nhận của controller nhận. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Danh tính service đã đăng ký và cấp phép truyền cho peer probe và biên nhận. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Viewer xem inventory & quan sát lưu trữ, operator điều khiển container, cấp phép lưu trữ control-plane, các thao tác host và gateway bị giới hạn |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer cho truy vấn log và thống kê, `service_role` cho `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Viewer xem inventory, operator thao tác bundle, admin sửa chữa, diễn tập và chuyển trạng thái hệ thống |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Mỗi thao tác kiểm tra danh tính đã đăng ký, chữ ký hoặc bằng chứng riêng của nghi thức khôi phục. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer đọc và xét duyệt, operator khởi động/dừng, quản trị viên quản lý đăng ký, tải lại gateway cục bộ, migration bản phát hành đã chuẩn bị, migration PostgreSQL bổ sung đã duyệt và giao thức bên nhận machine-credential |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer xem inventory, operator xem trước kiểm thử, log, build và chứng thực, admin dọn dẹp và ghi đè |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Quản trị viên instance qua private local Unix socket. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Thao tác room của operator, công cụ theo lượt và các adapter kết nối cục bộ. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Đọc control-plane, sửa chữa có giới hạn và các thao tác diễn tập chỉ dành cho máy |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (đọc); operator/admin (nạp dữ liệu) |

Khả năng tham gia cụm được cung cấp trên các controller, worker và daemon độc lập:

| Tệp | Service id (Netron) | Số method | Quyền yêu cầu |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | đọc đã xác thực và quản trị viên hạ cấp (step-down) |

Cùng với trình giám sát lõi (core supervisor):

| Tệp | Service id | Số method | Quyền yêu cầu |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | hỗn hợp — xem [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon cung cấp facade metrics được bảo vệ theo vai trò và import health service của Titan:

| Tệp | Service id | Số method | Quyền yêu cầu |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/control-plane đọc (bao gồm `getStorageStatus`); operator/control-plane `flush`; admin `cleanup` và `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` và `ready` công khai, 5 method chi tiết yêu cầu quyền đọc control-plane |

`OmnitronMetrics` yêu cầu xác thực quyền cho mọi method. Sử dụng `omnitron doctor` để kiểm tra những method chẩn đoán nào một daemon cụ thể đang phơi bày cho kết nối chưa xác thực. Công cụ sẽ báo cáo bề mặt phơi bày quan sát được dưới dạng `auth.anonymous-surface`.

## Quy ước đặt tên {#naming-convention}

Hầu hết các service id đều dùng dạng PascalCase `Omnitron<Subsystem>` không có
hậu tố phiên bản. `Health@1.0.0` là ngoại lệ và sẽ không
được đổi tên: id này là dạng có phiên bản riêng của Netron, do
`@omnitron-dev/titan-health` khai báo cho mọi ứng dụng import
module đó, nên Omnitron không thể tự ý thay đổi. Hãy truy vấn nó kèm đầy đủ hậu tố.

## Danh sách mà `availableServices` trả về {#what-availableservices-lists}

Khi `query_interface` thất bại, daemon sẽ ghi log danh sách các id mà nó hiện có.
Danh sách đó là một **tập cha (superset)** của trang này: các ứng dụng được quản lý có thể đăng ký
service riêng của chúng vào cùng registry Netron. Một ứng dụng có thể
đăng ký `TransformWorker` song song với các service của riêng daemon.
Một tên xuất hiện trong danh sách đó không phải là bằng chứng cho thấy đó là service của daemon, và việc nó vắng mặt
trên trang này cũng không phải là dấu hiệu thiếu sót.

Truy vấn các service thông qua cơ chế interface chuẩn của Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI và webapp cũng thực hiện chính xác điều này ở tầng bên dưới. Các client interface
có định kiểu được công bố từ subpath `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); các service khác có thể được truy vấn
không định kiểu thông qua `queryInterface(serviceId)`.

## Tóm tắt từng service {#per-service-summary}

Mỗi mục con liệt kê các method bạn có thể gọi trực tiếp. Để xem đầy đủ
kiểu tham số và kiểu trả về, hãy tham khảo `src/services/<name>.rpc-service.ts`
và các kiểu trong `src/shared/dto/` mà nó import.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Quy tắc cảnh báo và cơ chế gửi cho các ngưỡng do operator định nghĩa (metric
vượt giá trị, ứng dụng crash N lần, v.v.).

| Method | Tác dụng |
| ------ | ------ |
| `getRules()` | Tất cả quy tắc cảnh báo |
| `createRule(...)` | Định nghĩa quy tắc mới |
| `updateRule({id, expectedRevision?, ...})` | Cập nhật từng phần quy tắc (`expectedRevision` tùy chọn giúp chặn chỉnh sửa đồng thời) |
| `deleteRule({id, expectedRevision?})` | Xóa quy tắc (`AlertRuleTarget` kèm `expectedRevision` tùy chọn) |
| `getEvents({ruleId?, status?, limit?})` | Các sự kiện cảnh báo đã kích hoạt |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Đánh dấu đã xác nhận (acknowledged) |
| `getActiveAlerts({limit?, inboxFor?})` | Các cảnh báo đang kích hoạt, chưa được xử lý (truyền `inboxFor` để chiếu trạng thái đã đọc theo từng người dùng) |
| `markNotificationsRead({inboxFor, ids})` | Lưu biên nhận đã đọc trong hộp thư cảnh báo theo từng người dùng (`viewer`+) |
| `getSummary()` | Số lượng tổng hợp (open / acknowledged / resolved) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Xác thực người dùng, quản lý phiên và cấp phát JWT.

| Method | Tác dụng |
| ------ | ------ |
| `signIn(credentials)` | Bắt đầu phiên; trả về JWT + session id |
| `validateToken({token})` | Xác minh JWT; trả về các claim |
| `validateSession({sessionId})` | Xác minh session id |
| `refreshSession({sessionId})` | Gia hạn thời gian hết hạn của phiên |
| `signOut({sessionId})` | Hủy phiên |
| `getActiveSessions()` | Liệt kê các phiên đang hoạt động của chính người gọi |
| `changePassword({oldPassword, newPassword})` | Tự đổi mật khẩu |

`signIn`, `validateToken`, `validateSession`, `refreshSession` và
`signOut` đều là `allowAnonymous` (chính session id / token đóng vai trò
thông tin xác thực). `getActiveSessions` và `changePassword` là
`@Public({ auth: true })` — bất kỳ bên gọi đã xác thực nào cũng có thể gọi để thao tác trên
danh tính của chính mình (không giới hạn quyền admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Sao lưu, khôi phục và lập lịch cho cơ sở dữ liệu.

| Method | Tác dụng |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Sao lưu một lần cho một cơ sở dữ liệu |
| `createArtifactBackup({project, stack, kind, bucket?})` | Chụp bản sao `storage-objects` (chỉ định bucket tường minh) hoặc `tor-keys` của một stack |
| `createAllBackups(...)` | Sao lưu mọi cơ sở dữ liệu đã đăng ký |
| `createFullBackup(...)` | Sao lưu toàn bộ bao gồm cả trạng thái ngoài cơ sở dữ liệu |
| `listBackups({database?})` | Liệt kê các bản sao lưu hiện có |
| `restoreBackup({backupId, operationId?})` | Khôi phục từ một bản sao lưu |
| `deleteBackup({backupId})` | Xóa tệp sao lưu |
| `setSchedule({database, cron})` | Cấu hình sao lưu định kỳ |
| `getSchedule({database})` | Đọc lịch biểu hiện tại |
| `listSchedules()` | Mọi lịch biểu đã cấu hình |
| `getBackupStatus()` | Ngân sách truyền tải cơ sở dữ liệu hiệu lực, kết quả lịch biểu, lần chạy tiếp theo và mức độ bao phủ stack |
| `removeSchedule({database})` | Xóa lịch biểu |
| `listOperations()` | Các biên nhận sao lưu và khôi phục đang chờ xử lý, bao gồm các bản sao lưu `unknown` đã được xét duyệt |
| `getOperation({id})` | Đọc biên nhận thao tác được lưu giữ, hoặc `null` nếu không tồn tại |
| `cancelOperation({id, revision})` | Yêu cầu hủy đúng revision thao tác đã xét duyệt |
| `reconcileOperation({id, revision})` | Kiểm tra bằng chứng thực thi được lưu giữ sau khi mất quyền sở hữu backend; không bao giờ phát lại tác vụ |
| `acknowledgeUnknownBackup({id, revision, reason})` | Ghi nhận quyết định của quản trị viên cho phép tạo bản sao lưu mới trong khi vẫn giữ nguyên kết quả `unknown` và hạn chế khôi phục; có từ phiên bản 0.4.13 |

Được điều khiển bởi các lệnh `omnitron backup`. Các lệnh đọc (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) yêu cầu quyền
`viewer`; mọi thao tác thay đổi dữ liệu đều yêu cầu `admin`.

Một operation ID định danh một lần thử thực thi;
việc tái sử dụng nó sẽ không chạy lại thao tác sao lưu hoặc khôi phục. Hãy đọc biên nhận mới nhất
trước khi hủy hoặc đối soát: nếu revision đã thay đổi, yêu cầu sẽ bị từ chối. Thao tác hủy
có thể trả về `cancelling` hoặc `unknown` trong khi chưa xác nhận hoàn tất, và không
hoàn tác các bản ghi cơ sở dữ liệu đã được áp dụng bởi quá trình khôi phục. Quá trình đối soát chỉ quan sát
tài nguyên thực thi đã được ghi nhận; nó không thể suy đoán thành công từ việc thiếu tiến trình hay
chạy lại một thao tác chưa được xác nhận. Việc xét duyệt quản trị sẽ ghi lại tác nhân đã xác thực
và đúng revision; nó không chứng thực tệp lưu trữ hay dừng trình thực thi. Xem
[xét duyệt bản sao lưu không xác định](./cli.md#backup-unknown-review) để biết điều kiện chấp nhận online/offline
và yêu cầu tương thích runtime.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Truy cập tương thích tới các bản ghi thao tác theo từng ứng dụng cũ.

| Phương thức | Tác dụng |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Từ chối: hãy sử dụng quy trình triển khai bản phát hành/stack |
| `rollback({app, deployedBy?})` | Từ chối trước khi thực hiện bất kỳ thay đổi nào; hãy chọn bản phát hành trước đó thông qua quy trình stack |
| `getHistory({app?, limit?})` | Các bản ghi thao tác cũ được lưu giữ; các nhãn không phải là bằng chứng artifact |
| `listDeployableApps()` | Danh sách rỗng: không có trình thực thi artifact theo từng ứng dụng nào được cài đặt |

Các nhãn chiến lược lịch sử được lưu giữ như những yêu cầu đã ghi nhận, không phải bằng chứng của một đợt triển khai (rollout) đã được thực hiện.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Khám phá các mục tiêu do Omnitron quản lý qua Docker và SSH.

| Phương thức | Tác dụng |
| ------ | ------ |
| `discoverContainers()` | Quét Docker cục bộ |
| `discoverNodes({hosts})` | Quét SSH trên các host được chỉ định |
| `scanAll()` | Quét kết hợp |

Được sử dụng bởi `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus sự kiện liên tiến trình qua Netron. Ứng dụng web đăng ký (subscribe) tại đây để nhận các cập nhật giao diện trực tiếp.

| Phương thức | Tác dụng |
| ------ | ------ |
| `subscribe({channels, ...})` | Đăng ký một thuê bao (subscriber); trả về `subscriberId` |
| `unsubscribe()` | Hủy đăng ký thuộc quyền sở hữu của kết nối đang gọi |
| `getStats()` | Số lượng subscriber |

Cả ba phương thức đều cho phép người xem (viewer). Việc phát hành sự kiện chỉ diễn ra nội bộ trong daemon.

Các hằng số kênh có định kiểu và payload sự kiện được xuất từ
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — bao gồm `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, cùng với các kiểu `DaemonEvent<T>` và `EventChannel`):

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

Các thao tác fleet đa node: đăng ký node, rút tải (drain), thiết lập vai trò.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listNodes()` | Tất cả các node đã đăng ký |
| `getNode({nodeId})` | Kiểm tra một node |
| `getSummary()` | Tổng hợp trạng thái sức khỏe / số lượng |
| `registerNode(registration)` | Thêm một node vào fleet |
| `removeNode({nodeId})` | Xóa node |
| `setRole({nodeId, role})` | Nâng cấp / hạ cấp vai trò của một node |
| `drainNode({nodeId})` | Đặt lệnh tạm giữ phân bổ endpoint (`{ success, drainRevision }`); các tiến trình đang chạy vẫn tiếp tục hoạt động |
| `resumeNode({nodeId, drainRevision})` | Gỡ bỏ lệnh tạm giữ phân bổ khi node có heartbeat mới (`<= 30s`) và `drainRevision` khớp (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Gỡ bỏ lệnh tạm giữ phân bổ trên một node ngoại tuyến và đánh dấu node đó là ngoại tuyến (`admin`) |

Các thao tác đọc (`listNodes`, `getNode`, `getSummary`) yêu cầu quyền `viewer`;
các thao tác cập nhật danh mục và tạm giữ phân bổ (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
yêu cầu quyền `operator`; `releaseOfflineNode` yêu cầu quyền `admin`. Trình lập lịch (scheduler) ghi nhận trạng thái hoạt động cục bộ (liveness) đối với bản đăng ký của chính nó.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Kiểm tra sức khỏe chủ động — chạy các phép kiểm tra HTTP / TCP / DB theo yêu cầu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `checkApp({appName, port?})` | Kiểm tra một ứng dụng |
| `checkApps()` | Kiểm tra mọi ứng dụng |
| `checkInfrastructure()` | Kiểm tra Postgres / Redis / v.v. |
| `checkAll()` | Báo cáo sức khỏe toàn nền tảng |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Danh mục hạ tầng đã cấp phát, điều khiển container và ingress thuộc quyền sở hữu của host.

| Phương thức | Tác dụng |
| ------ | ------ |
| `getState()` | Toàn bộ trạng thái hạ tầng (container, biến môi trường, mạng) |
| `listContainers()` | Tất cả các container được quản lý |
| `getConnectionInfo({service})` | Thông tin host / cổng / thông tin xác thực đã phân giải cho một dịch vụ logic |
| `getContainerLogs({container, tail?})` | Xem các dòng log cuối của một container |
| `startContainer({container, expectedContainerId?})` | Khởi động một container được quản lý (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Dừng một container được quản lý (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Xóa một container được quản lý (`ManagedContainerTarget`) |
| `reviewStack` | Kiểm tra hạ tầng stack hiện có để bảo toàn mà không đối soát lại (reconcile) |
| `provisionStack` / `inspectHostServices` | Đối soát hoặc kiểm tra hạ tầng trên host đang thực thi |
| `observeHostStartup` | Thăm dò các đơn vị (unit) host được chọn mà không đọc dòng lệnh, log hoặc thông tin xác thực |
| `selectGatewayModule` | Xác minh và chọn module Lua đã được rà soát trên một gateway được giữ lại dưới điểm dừng của bên nhận |
| `configureHostIngress` / `getHostIngress` | Cấu hình quyền sở hữu ingress hoặc đọc trạng thái đã cấu hình/quan sát được |
| `checkHostIngress` / `validateHostIngress` | Kiểm tra thay đổi được đề xuất và xác thực đầu vào công bố (publication inputs) |
| `applyHostIngress` / `removeHostIngress` | Công bố hoặc gỡ bỏ ingress của một chủ sở hữu kèm theo kiểm tra thế hệ (generation) |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Khôi phục chủ sở hữu hoặc hoàn tác một lượt tiếp quản bằng thế hệ kỳ vọng |
| `recoverHostIngress` | Khôi phục một lần công bố ingress bị gián đoạn |
| `observeStorage` / `storageActivity` | Đọc biên dung lượng lưu trữ cục bộ, giới hạn mount và các lượt đặt chỗ lô lưu trữ đang hoạt động/tạm dừng (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Kiểm tra, đặt chỗ, gửi và quyết toán các phiếu lô lưu trữ có giới hạn của controller (`CONTROL_PLANE_ROLES`) |

Người xem (viewer) có thể đọc danh mục và log. Việc khởi động, dừng và xóa container
yêu cầu quyền operator hoặc administrator. Thông tin kết nối, cấp phát, kiểm tra host
và chọn gateway cho phép operator, administrator và các máy đã xác thực.
Cấu hình ingress, hoàn tác tiếp quản và khôi phục yêu cầu `admin`
hoặc `service_role`. Thông tin xác thực dịch vụ chỉ cấp quyền cho các phương thức cho phép nó.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Tích hợp Kubernetes.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Liệt kê các pod |
| `getPod({name, namespace?})` | Xem một pod |
| `deletePod({name, namespace?})` | Xóa pod |
| `getPodLogs({name, namespace?, tail?})` | Xem các dòng log cuối |
| `listDeployments({namespace?})` | Liệt kê các deployment |
| `scaleDeployment({name, replicas, namespace?})` | Thay đổi số lượng bản sao (scale) |
| `restartDeployment({name, namespace?})` | Khởi động lại cuốn chiếu (rolling restart) |
| `listServices({namespace?})` | Liệt kê các service |
| `execInPod({pod, command, namespace?})` | Chạy lệnh trong pod |

Được điều khiển bởi `omnitron k8s ...`. Mọi phương thức đều yêu cầu `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Truy vấn + truyền phát (streaming) log.

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc log |
| `getLogStats()` | Thống kê kích thước log + xoay vòng (rotation) theo từng ứng dụng |
| `getIngestionStats()` | Tổng số đã nạp / bị loại bỏ và độ sâu bộ đệm |
| `streamLogs({app?, level?, search?, tail?, since?})` | `tail` mục gần nhất, theo thứ tự cũ nhất trước (mặc định 100) |
| `readLocalLaunchLogs({app, ...})` | Đọc các tệp khởi chạy stdout/stderr cục bộ (`service_role`) |

`omnitron logs` gọi `queryLogs` hoặc `streamLogs`. Lưu ý rằng
bộ lọc toàn văn là `search`, không phải `grep`, và `streamLogs` hoạt động theo cơ chế
thăm dò (poll) — nó trả về một trang kết thúc tại thời điểm hiện tại chứ không giữ mở
một kết nối đăng ký (subscription).

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Sử dụng `OmnitronNodes` để kiểm tra một máy đã đăng ký, xem lịch sử sức khỏe hoặc quản lý phần mềm của nó. Xem [Phân phối và khôi phục Linux](./cluster.md#linux-system-delivery) để biết thứ tự các thao tác.

| Danh mục phương thức | Các phương thức |
| --------------- | ------- |
| Danh mục (Inventory) | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kiểm tra | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Lịch sử | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Khác | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon từ xa | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh và telemetry | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Sửa chữa lịch sử (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Thao tác bundle | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Diễn tập gửi cảnh báo](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Khôi phục stage thụ động | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Phân phối và kích hoạt hệ thống | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Nâng cấp | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Triển khai backend được quản lý | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Bao gồm cơ chế thanh thời gian hoạt động (uptime-bar) mà ứng dụng web sử dụng để vẽ
các thanh trạng thái sẵn sàng màu xanh lá/vàng/đỏ.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Tự động hóa Xec và shell, được dùng chung bởi Console, CLI và MCP cục bộ. Từ Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` và các run ID ổn định do bên gọi tạo đều dùng chung một hợp đồng thực thi bền vững. Mọi phương thức đều yêu cầu quyền `admin`; phiên làm việc của người dùng được xác thực lại tại ranh giới dịch vụ. Các thao tác thay đổi trạng thái phải ghi nhận một ý định kiểm toán (audit intent) trước khi có hiệu lực.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createPipeline(definition)` | Định nghĩa một pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Thay thế có điều kiện định nghĩa đã được rà soát, giữ nguyên ID và lịch sử chạy của nó |
| `getPipeline({id})` | Đọc một pipeline, phiên bản (revision) và khả năng cập nhật có điều kiện của nó |
| `listPipelines()` | Liệt kê tất cả các định nghĩa đã đăng ký |
| `listWorkspace({project, stack?, limit?})` | Trả về các định nghĩa và tóm tắt lượt chạy lịch sử cho không gian làm việc được chọn. Các định nghĩa sử dụng mục tiêu hiện tại của chúng và các lượt chạy sử dụng mục tiêu đã được ghi nhận tại thời điểm tiếp nhận (admission). |
| `deletePipeline({id})` | Xóa một pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Lưu bền vững một yêu cầu ổn định mà không thực thi nó |
| `startRun({runId, expectedDigest, params?})` | Nhận xử lý yêu cầu đã rà soát một lần duy nhất, hoặc khôi phục biên nhận hiện có của nó |
| `resumeRun({runId, expectedDigest, params?})` | Tiếp tục điểm kiểm tra (checkpoint) đã rà soát, bảo toàn phần công việc đã hoàn thành và chặn các tác động không chắc chắn |
| `reconcileRun({runId})` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối lại, giữ nguyên trạng thái hội tụ mục tiêu hoặc kết quả không xác định |
| `executePipeline({runId, id, expectedRevision, params?})` | Chuẩn bị và bắt đầu thông qua cùng một hợp đồng run-ID ổn định |
| `cancelRun({runId})` | Yêu cầu hủy bỏ và chờ lượt thực thi thuộc quyền sở hữu kết thúc |
| `getRunStatus({runId})` | Xem một lượt chạy cùng đầu ra và thông tin chẩn đoán bị giới hạn theo từng bước |
| `listRuns({pipelineId?, limit?})` | Tóm tắt lịch sử có giới hạn; loại trừ đầu ra của bước và các tham số |
| `inspectPhysicalRestore({project, stack, ...})` | Kiểm tra một buổi diễn tập khôi phục PostgreSQL vật lý và bằng chứng đã ghi nhận của nó |

Xem [Tự động hóa Xec](./automation.md) để biết các giới hạn thực thi, rà soát phiên bản, hủy bỏ và khôi phục khi lỗi. Một bước `kind: "release"` mang theo `PipelineReleaseTarget`: dự án đã đăng ký, stack, ứng dụng, định danh artifact nguồn tạo và điểm vào (entry) đã biên dịch tương đối theo gói. Chủ sở hữu thường trú (resident owner) đã xác minh sẽ cung cấp tệp thực thi. Các bản ghi `PipelineReleaseExecution` theo từng lần thử tách biệt bằng chứng cài đặt và chủ sở hữu quan sát được khỏi định nghĩa đã lưu. Xem [các bước phát hành được ghim](./automation.md#execute-a-pinned-release). Một tiến trình con không phải là sandbox cho mã agent không đáng tin cậy.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` chỉ dành cho quản trị viên: phương thức này thu thập các khai báo bootstrap trong các tiến trình con có giới hạn và lưu trữ snapshot thành công gần nhất. Nó trả về `refreshed` và `failures` theo từng ứng dụng, đồng thời giữ lại metadata trước đó nếu xảy ra lỗi. Ở quyền viewer, `getTopology` và `getTopologyWorkspace` báo cáo nguồn khai báo, thời điểm thu thập và các cảnh báo về độ bao phủ mà không cần import mã bootstrap. Xem [độ bao phủ khai báo](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` là một thao tác tường minh dành cho viewer. Nó so sánh hash và số byte của các archive được giữ lại với danh mục bản phát hành, báo cáo các entry point đã cài đặt bị sửa đổi cùng metadata build của framework, và không bao giờ tạo launch receipt. Phía node tương ứng của nó, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, chấp nhận các khóa kiểm kê chuẩn của owner và cho phép người đọc là con người cũng như các danh tính dịch vụ cluster đã xác thực. Cả hai đều chỉ đọc, có giới hạn và không có mặt trong quá trình polling trạng thái. Xem [bằng chứng phát hành](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` là một thao tác dành cho viewer. Nó trả về các bước kiểm tra điều kiện tiên quyết có gắn dấu thời gian, các thay đổi dự kiến và phạm vi chưa được xác minh một cách rõ ràng mà không cấp phát tài nguyên hay import các bootstrap của ứng dụng. Các tên cấu hình được import sẽ phân giải về cùng phạm vi runtime như Start; báo cáo vẫn giữ nguyên tên project và stack công khai. Các luồng đọc đồng thời sẽ chia sẻ chung một lượt kiểm tra đang diễn ra. Xem [sẵn sàng trước khi khởi chạy](./console.md#stacks).

Registry của project và stack cung cấp các kiểm tra bản phát hành, thao tác tài khoản, quyền sở hữu hạ tầng và biên nhận vòng đời theo từng node.

| Danh mục phương thức | Các phương thức |
| --------------- | ------- |
| Dự án | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Ứng dụng và topology của dự án | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace mục tiêu | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Kiểm kê stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Vòng đời | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Quyền sở hữu hạ tầng | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Cấu hình host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Tài khoản stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Dừng và tiếp tục trên node nhận | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Định tuyến và bàn giao trên node nhận | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Điều phối vị trí | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Chuẩn bị bản phát hành | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Di trú và khôi phục | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Triển khai | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` và `migrateRelease` (chỉ dành cho admin) xem xét và chạy các lượt di trú đã chuẩn bị của bản phát hành cục bộ trên các binding PostgreSQL được giữ lại cùng sổ cái theo từng chương trình (bị từ chối bởi `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (chỉ dành cho admin) gắn kết các bộ đếm lần thử dùng một lần trên controller cho việc điều phối bản phát hành có thể tiếp tục lại, còn `checkRelease`/`deployReviewedRelease` chấp nhận `applicationChange` (`{ add }` hoặc `{ returnOf }`) với `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
chỉ dành cho admin. Khi không có `review`, phương thức này xem trước một lượt tải lại gateway từ working-tree cục bộ
cho một thay đổi `lua/*.lua` duy nhất giữa hai Git commit 40 ký tự khác nhau
trên bản checkout được mount và container được giữ lại (`operation: 'reload'` hoặc
`'adopt'`). Truyền `retainedStop` (UUID v4 viết thường của thao tác dừng
`--keep-infrastructure` đã hoàn tất hiện tại trên một stack cục bộ đang tắt) sẽ xem xét gateway của bản checkout
nguội mà không khởi chạy ứng dụng (`savedStart: null`,
`launch: 'separate-review-required'`). Truyền chuỗi digest SHA-256 64 ký tự
`review` được trả về sẽ áp dụng chính xác chuyển đổi đó và ghi nhật ký kiểm toán
`project.infrastructure.reload-gateway` (bao gồm cả `retainedStop` nếu có)
mà không ghi lại đường dẫn cục bộ, nội dung tệp hay các quan sát từ worker.

`reviewGatewayPreparation` và `retryPublishedApplications` (cả hai đều chỉ dành cho admin)
điều phối việc khôi phục đã được xem xét sau khi một lần tải lên gateway trực tiếp bị từ chối.
`reviewGatewayPreparation` xác minh cả hai cây ứng dụng đã cài đặt, bộ chọn trực tiếp,
thế hệ đang phục vụ và bằng chứng từ chối dưới một lease của host, rồi trả về
`{ gatewayReview }`. Truyền `gatewayReview` vào `retryPublishedApplications`
sẽ thực hiện một lần thử lại duy nhất chỉ dành cho tài nguyên tĩnh mà không cài đặt lại ứng dụng,
thay đổi bộ chọn hay tải lại gateway.

`updateProject({ name, path })` thay đổi vị trí đã đăng ký trong khi vẫn giữ nguyên
tên project, lịch sử đăng ký, cài đặt stack đã bật và namespace của workspace.
Phần tên thư mục cuối cùng không phải là yêu cầu đổi tên. Hãy dừng các stack đang chạy hoặc đang khởi chạy trước khi
di chuyển một project sang thư mục phát hành khác. Cấu hình sẽ được tải lại từ
đường dẫn mới ở lần khởi chạy tiếp theo. Một đường dẫn bị từ chối sẽ giữ nguyên thông tin đăng ký không đổi.
Hãy sử dụng thư mục phát hành bất biến cho các bản cập nhật; nếu không, symlink `current` có thể thay đổi
sẽ khiến định nghĩa tiến trình và danh tính gói đã cài đặt không khớp nhau.

Phân quyền: mọi thao tác đọc (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) yêu cầu quyền
`viewer`; `startStack`, `stopStack` và `resumeInstalledStack` yêu cầu quyền `operator`; các thao tác CRUD của project
(`addProject`, `updateProject`, `removeProject`) và CRUD của stack
(`createStack`, `deleteStack`) yêu cầu quyền `admin`. Các thao tác thay đổi mục tiêu (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) cũng yêu cầu quyền `admin`. Chúng lưu trữ ý định mục tiêu,
không phải cấu hình triển khai thực thi. Xem [hợp đồng workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` và
`stopStack({ project, stack, review?, keepInfrastructure? })` dùng chung một chế độ
boolean nghiêm ngặt. Nếu bỏ qua hoặc truyền `false`, các container của stack sẽ bị xóa sau khi ứng dụng
dừng; nếu truyền `true`, chúng và quyền sở hữu của chúng sẽ được giữ lại. Chuỗi, số và `null` đều
không hợp lệ. Chế độ này là một phần của review digest, kế hoạch của node và giấy phép cluster
có chữ ký; việc thay đổi chế độ sẽ làm mất hiệu lực bản xem xét. Một biên nhận giữ lại đã xác nhận sẽ ghi nhận
`keepInfrastructure: true`, `keptContainers` và một danh sách `removedContainers` rỗng.
Trường công khai `stopOperation.keepInfrastructure` duy trì chế độ đã chọn xuyên suốt các lần tải lại trang
và backend. Việc giữ lại sẽ bảo toàn lựa chọn bản phát hành nhưng vô hiệu hóa tự động
khởi động ứng dụng, tương tự như một lần dừng hoàn toàn. Nó không bổ sung đường dẫn thực thi chỉ dành cho
quản trị viên hay cấp quyền thay đổi trạng thái cho viewer.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Thao tác CRUD secret được mã hóa.

| Phương thức | Tác dụng |
| ------ | ------ |
| `get({key})` | Giải mã và đọc một secret |
| `set({key, value})` | Mã hóa và lưu trữ |
| `delete({key})` | Xóa |
| `list()` | Liệt kê các khóa (ẩn giá trị) |
| `generate({key, bytes?, encoding?})` | Tạo và lưu trữ một secret ngẫu nhiên mà không trả về bản rõ |
| `copy({from, to})` | Sao chép một secret giữa các khóa vault mà không làm lộ bản rõ |

Luôn được bảo vệ bởi vai trò `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Đồng bộ hóa trạng thái liên daemon (giao tiếp giữa các dịch vụ, được sử dụng ở
chế độ cluster).

| Phương thức | Tác dụng |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Kéo dữ liệu đồng bộ đang chờ xử lý |
| `issueAlertDrill()` | Đưa một sự cố thử nghiệm có đánh dấu vào hàng đợi trên worker cho controller đã xác thực |
| `inspectAlertDrill(ticket)` | Đọc bằng chứng trên worker cho ticket gốc. Cả hai phương thức diễn tập đều yêu cầu `service_role`. |
| `ackDrained({ids})` | Xác nhận những gì bên gọi đã tiếp nhận bền vững |
| `getSyncStatus()` | Trạng thái đồng bộ hiện tại |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Đọc một trang có giới hạn các số liệu lịch sử được giữ lại; dành cho admin hoặc danh tính dịch vụ |
| `acknowledgeReconciliation({proofs})` | Đối soát bằng chứng được giữ lại với các bằng chứng cơ sở dữ liệu gắn với payload (chỉ dành cho danh tính dịch vụ) |

`drainBuffer` và `readUnverifiedMetrics` chấp nhận quản trị viên và các máy đã xác thực. Chỉ `service_role` mới có thể xác nhận một batch đã được rút hoặc đối soát bằng chứng lịch sử. Quản trị viên kiểm tra và sửa chữa bản ghi thông qua `OmnitronNodes.reconcileNodeMetrics` trên controller. Kiểm tra là hành vi mặc định. Truyền `restore: true` để sửa chữa. Controller gắn kết mỗi batch với kết nối node đã xác thực của nó. Tất cả các vai trò đọc của Console và máy đã xác thực đều có thể gọi `getSyncStatus`.

Quá trình nhân bản production sử dụng kết nối mesh đã xác thực của master để kéo
các batch `drainBuffer` từ từng slave. Master tiếp nhận một batch trước khi gọi
`ackDrained`; các mục đang chờ vẫn sẵn sàng để thử lại cho đến khi được xác nhận.
Các mục bị từ chối vẫn ở trạng thái chờ. Các mục bị loại bỏ vĩnh viễn được ghi log ở mức
lỗi và được xác nhận tường minh.

Hãy kiểm tra các mục đang chờ, lần
xác nhận gần nhất, khả năng kết nối tới node và log của mesh khi chẩn đoán quá trình nhân bản.
Một kết quả đọc không khả dụng đồng nghĩa với trạng thái không xác định, chứ không phải hàng đợi tồn đọng rỗng.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Kiểm kê thông tin host.

| Phương thức | Tác dụng |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU, bộ nhớ, các điểm mount, giao diện mạng ngoài, container và daemon đang chạy của host. Một lượt đọc mới sẽ chờ một lần thu thập dùng chung khi snapshot trong cache đã cũ; truyền `{ fresh: true, section: 'disks' }` để lấy một `DiskSnapshot` gọn nhẹ. |

Ứng dụng web sử dụng phương thức này cho thẻ thông tin host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Phương thức | Vai trò | Tác dụng |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Thống kê relay cho các trình đọc được ủy quyền và các peer máy trên master |
| `previewReset({ scope })` | `admin` | Xem trước kích thước bảng bị ảnh hưởng (`TelemetryResetPreview`) và cấp một UUID review dùng một lần có hiệu lực trong 2 phút |
| `resetHistory({ scope, review })` | `admin` | Xác minh review đã gắn kết, cắt ngắn (truncate) các bảng đã chọn và commit biên nhận kiểm toán `telemetry.reset` trong một giao dịch duy nhất (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Tra cứu `TelemetryResetResult` đã commit (hoặc `null`) sau khi phản hồi xác nhận bị thất lạc |

Các worker sử dụng giao thức `OmnitronSync` đã xác thực để sao chép log và metric; một controller sẽ xác nhận dữ liệu đã commit (xem [bằng chứng sao chép](./cluster.md)).

Các thao tác đặt lại yêu cầu một PostgreSQL controller có bật lưu trữ kiểm toán (các worker/slave và daemon chỉ dùng SQLite sẽ từ chối chúng). Mỗi review được gắn kết với `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`), và danh tính cơ sở dữ liệu/bảng (`oid` và `pg_relation_filenode`) của bên gọi, hết hạn sau 120 giây và được tiêu thụ trước khi quá trình thực thi cơ sở dữ liệu bắt đầu.

Các DTO dùng chung và runtime type guard được export từ `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` và `isTelemetryResetResult`. Xem [`omnitron telemetry reset`](./cli.md#telemetry-reset) và [Đặt lại lịch sử telemetry](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Các controller, worker và daemon độc lập báo cáo sự tham gia của chúng. Một controller đã đăng ký tham gia sẽ báo cáo thêm PostgreSQL lease của mình.

| Phương thức | Tác dụng |
| --- | --- |
| `getClusterState()` | Quyền hạn (authority), lý do, epoch bền vững, độ tươi mới của lease, leader đang quan sát và số lượng peer |
| `stepDown()` | Hạ cấp cục bộ và giải phóng epoch của controller này |
| `isLeader()` | Cho biết node này có đang giữ một lease mới được xác nhận hay không |

Mọi thao tác đọc đều yêu cầu quyền viewer/operator/admin hoặc một danh tính service control-plane. Thao tác step-down yêu cầu quyền quản trị viên. Các phương thức bỏ phiếu ẩn danh và heartbeat trước đây đã bị xóa. Việc quan sát lease không phải là cơ chế rào chắn (fence) cho các tác dụng từ xa; xem [điều phối cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Tiếp nhận và truy vấn trace phân tán.

| Phương thức | Tác dụng |
| ------ | ------ |
| `ingestSpan(span)` | Đẩy một span đơn lẻ |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Lấy một trace |
| `queryTraces(filter)` | Lọc theo service / thao tác / thời lượng / tag / khoảng thời gian |
| `getServiceMap()` | Cấu trúc liên kết gọi service được suy xuất |

## Tóm tắt vai trò xác thực {#auth-role-recap}

| Vai trò | Thành viên | Khả năng điển hình |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`, `operator`, `admin` | Kiểm tra chỉ đọc |
| `operator` | `operator`, `admin` | Vòng đời + mở rộng quy mô (scale) |
| `admin` | Chỉ `admin` | Thực thi tùy ý, tự động hóa, SSH, tắt máy, secrets, thay đổi vai trò |
| anonymous | Bất kỳ ai có quyền truy cập socket | `ping` và các endpoint đăng nhập/phiên công khai |

Các phương thức trên cùng một service có thể khác nhau về vai trò:
- `OmnitronAuth.signIn` là anonymous; `OmnitronAuth.getActiveSessions` yêu cầu bất kỳ bên gọi nào đã xác thực (`@Public({ auth: true })`), hoạt động trên chính danh tính của bên gọi — không giới hạn chỉ cho admin.
- `OmnitronProject.listProjects` dành cho viewer; `OmnitronProject.startStack` dành cho operator; `OmnitronProject.deleteStack` dành cho admin.

## Truy vấn service từ mã nguồn của bạn {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IDaemonService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

// Services without a published interface are queried untyped:
const deploy = await peer.queryInterface('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

Cùng một đoạn mã đó hoạt động với daemon từ xa bằng cách thay đổi URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` cũng export các helper control-plane dùng chung bao gồm `isLostRpcAcknowledgement` (phân biệt giữa mất mát truyền tải mơ hồ với từ chối RPC đã được xác nhận), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` và `projectStarterOptions`.

### Khai báo bootstrap chỉ nhận yêu cầu — `defineRequestOnly` {#define-request-only}

Khi một artifact bootstrap đã niêm phong phải tiếp nhận các yêu cầu trên một port offset đã dịch chuyển trong khi trì hoãn các tác vụ nền có tác dụng phụ cho đến khi được xác minh tường minh, hãy export định nghĩa của nó bằng `defineRequestOnly(input, spec)` từ `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Hàm này lọc bỏ các module chỉ chạy nền không có cổng lắng nghe hoặc cấu trúc liên kết lộ ra ngoài, áp dụng `spec.portOffset`, và niêm phong các lifecycle hook để các trình đọc metadata và process owner thông thường không thể vô tình khởi chạy các worker đang được trì hoãn.

## Các anti-pattern cần tránh {#anti-patterns}

- **Gọi các phương thức làm thay đổi trạng thái qua TCP plane công khai mà không có RBAC.** Các phương thức cấp operator làm thay đổi trạng thái ứng dụng — chỉ mở ra sau lớp xác thực phù hợp.
- **Thực hiện các lời gọi chạy lâu trên RPC.** Một số phương thức (triển khai, khôi phục sao lưu) có thể chạy hàng phút — hãy ưu tiên mô hình fire-and-forget (khởi chạy tác vụ; sau đó poll trạng thái) thay vì giữ một kết nối RPC kéo dài.
- **Gửi telemetry chưa xác thực tới daemon.** Các worker được quản lý giữ lại các mục sao chép trong outbox của chúng. Hãy giám sát việc phân phối thông qua node đã đăng ký và các biên nhận lưu trữ bền vững của nó.
- **Coi `OmnitronSync` như một API công khai.** Đây là hạ tầng kết nối nội bộ giữa các daemon. Cấu trúc của nó có thể thay đổi giữa các bản phát hành mà không cần báo trước.

## Các service phát hành và kiểm toán {#release-and-audit-services}

`OmnitronRelease` cung cấp `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` và `deployments`. Các operator có thể sử dụng `previewTests` để kiểm tra danh sách test được chọn tại bản sửa đổi dự án được yêu cầu trước khi bắt đầu build. `prune` (chỉ dành cho admin) chấp nhận phạm vi `project` tùy chọn, bảo vệ các lựa chọn stack đang hoạt động (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, và bằng chứng worker hoặc consumer) cùng với lịch sử kiểm toán, từ chối `apply: true` kiểu cũ, và yêu cầu chuỗi `review` digest dạng hex 64 ký tự được trả về bởi bước xem trước của nó trước khi xóa artifact. Trạng thái thực thi build và artifact tách biệt với lịch sử triển khai. Xem [Phát hành và xác minh](./releases.md) để biết quy trình làm việc.

`OmnitronAudit` cung cấp `available` và `list`, cả hai đều giới hạn cho quản trị viên. Hãy kiểm tra tính khả dụng trước khi diễn giải một kết quả rỗng là bằng chứng cho thấy không có thao tác nào diễn ra. Nhật ký kiểm toán ghi lại ai đã yêu cầu các thay đổi trên control-plane và kết quả của chúng.

## Quản trị Console và SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Xem [Truy cập Console](./access.md) để biết về giao dịch, kiểm toán và thu hồi quyền.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Xem [Không gian làm việc SSH](./terminal.md) để biết về quyền sở hữu, xác minh host và I/O nhị phân có giới hạn. Cả hai service đều được đăng ký trên master; chúng không phải là các API quản lý người dùng của ứng dụng.

## Các phương thức daemon service bổ sung {#additional-daemon-service-methods}

| Service | Các phương thức công khai |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |

## Các service không gian làm việc tệp {#file-workspace-services}

| Tệp | ID service | Phương thức | Cổng kiểm soát vai trò |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | danh tính service mesh đã xác thực |

`OmnitronFiles` là API quản trị viên chỉ có trên master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Mỗi lời gọi đều xác thực lại thẩm quyền của con người; các thao tác thay đổi dữ liệu và đọc nội dung đều yêu cầu mục đích kiểm toán (audit intent).

`OmnitronFileNode.invoke` chạy trên mỗi node và chỉ chấp nhận giao thức tệp định kiểu v1 cho các peer service control-plane đã xác thực. Nó triển khai quyền truy cập OS, staging riêng tư và biên nhận ghi bền vững. Đây không phải là một RPC proxy cho trình duyệt hoặc ứng dụng. Xem [Không gian làm việc tệp](./files.md).

Các thao tác dừng, tiếp tục, định tuyến và bàn giao phía bên nhận trong `OmnitronProject` chỉ chấp nhận chứng chỉ máy đã xác thực. `stopStack` và `resumeInstalledStack` điều phối chúng thay mặt cho một operator. Các node xác minh quyền sở hữu và điều kiện tiếp nhận trước khi áp dụng tác dụng. Các biên nhận bền vững của chúng khả dụng cho controller sau khi xảy ra gián đoạn truyền tải.

`OmnitronProject` cũng điều phối các migration PostgreSQL bổ sung đã qua rà soát thông qua sáu phương thức (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), ủy quyền việc rào chắn writer (writer fencing) và lưu trữ kết quả bền vững cho service Unix-socket cục bộ độc lập `OmnitronPreservedDataOwner` của bên nhận (`serveMigrationDataOwner` từ `@omnitron-dev/omnitron/recovery-review`). Ngoài ra, `OmnitronFlows` cung cấp `markNotificationsRead` (và `inboxFor` trên `notifications`) cùng với `OmnitronAlerts.markNotificationsRead` để đồng bộ hóa biên nhận đã đọc của hộp thư đến riêng tư qua Netron (`daemon.inbox_changed`). Các thao tác thay đổi container trên `OmnitronInfra` chấp nhận `ManagedContainerTarget` (`expectedContainerId`) để một hành động lỗi thời không thể tác động lên một container đã được tạo lại. Xem [Các migration PostgreSQL bổ sung đã qua rà soát](./migrations.md#reviewed-additive-postgres-migrations).

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — service `OmnitronDaemon` + mô hình xác thực
- [Kiến trúc](./architecture.md) — nơi các service này hoạt động
- [CLI](./cli.md) — hầu hết các lệnh ánh xạ trực tiếp tới một phương thức tại đây
- [Console](./console.md) — ứng dụng web sử dụng cùng các service này
