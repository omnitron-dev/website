---
sidebar_position: 6
id: "vi/omnitron/services-reference"
slug: "/vi/docs/omnitron/services-reference"
title: "Tham chiếu dịch vụ"
description: "Mọi dịch vụ RPC được daemon cung cấp — tên, phương thức, vai trò."
locale: "vi"
canonicalId: "omnitron/services-reference"
canonicalSha256: "5b6e7f2c8810ebd0"
---

# Tham chiếu dịch vụ {#services-reference}

Tra cứu service id và số lượng phương thức công khai cho [mã nguồn được lập chỉ mục](../reference/api-index.mdx) bên dưới. Vai trò, giới hạn truyền tải và các module đang bật sẽ quyết định những lời gọi nào một client có thể thực hiện. Quản trị viên cục bộ và một peer đã đăng ký sử dụng các dịch vụ khác nhau để xem xét quá trình chuyển giao flow. [Xác thực daemon](./daemon.md#auth-flow)

Kiểm tra lại trang này từ thư mục gốc của kho lưu trữ website, thay thế đường dẫn mẫu
bằng bản checkout mã nguồn Omni bạn đã lấy riêng:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Quá trình kiểm tra sẽ đọc từng lớp dịch vụ và các phương thức `@Public` riêng của nó từ daemon cùng dịch vụ health của Titan được import vào, sau đó đối chiếu với bảng. Xem
[hướng dẫn checkout mã nguồn](../community/contributing.md#work-on-the-documentation).

## Chỉ mục nhanh {#quick-index}

| Tệp | Service id (Netron) | Phương thức | Cổng vai trò (điển hình) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | quyền đọc control-plane (trạng thái); quản trị viên Unix cục bộ (địa chỉ điều khiển và công bố Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (quyền hiệu lực) + admin (tài khoản) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + phiên tương tác trực tiếp của người dùng / CLI cục bộ đáng tin cậy |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (đọc + xác nhận đã đọc của chính mình) + operator (thay đổi dữ liệu) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | hỗn hợp (5 allowAnonymous; 2 yêu cầu xác thực) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (đọc) + admin (thay đổi dữ liệu) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (lịch sử) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (đăng ký, hủy đăng ký, thống kê) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer đọc dữ liệu, operator kiểm kê & giữ chỗ phân bổ (`drainNode`/`resumeNode`), admin phát hành ngoại tuyến |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator xem trước đồ thị và gửi đề xuất phòng. Quản trị viên quản lý kích hoạt, phân phối và xác nhận đã đọc. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Quản trị viên chuẩn bị, mời, thu hồi, phân phối và kiểm tra biên nhận của controller tiếp nhận. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Danh tính dịch vụ đã đăng ký và chấp nhận truyền tải cho peer probe và biên nhận. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Viewer xem kiểm kê & quan sát lưu trữ, operator điều khiển container, chấp nhận lưu trữ control-plane, các thao tác host và gateway bị hạn chế |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer cho truy vấn log và thống kê, `service_role` cho `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Viewer xem kiểm kê, operator thực hiện thao tác bundle, admin sửa chữa, diễn tập và chuyển đổi trạng thái hệ thống |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Mỗi thao tác kiểm tra danh tính đã đăng ký, chữ ký hoặc bằng chứng riêng của nghi thức. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + phiên tương tác trực tiếp của người dùng / CLI cục bộ đáng tin cậy |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer đọc và xem xét, operator khởi động/dừng, quản trị viên quản lý đăng ký, nạp lại gateway cục bộ, migration bản phát hành đã chuẩn bị, migration PostgreSQL bổ sung đã được xem xét và giao thức bên nhận thông tin xác thực máy |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer xem kiểm kê, operator xem trước kiểm thử, log, build và chứng thực, admin dọn dẹp và ghi đè |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Quản trị viên instance qua Unix socket cục bộ riêng tư. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Thao tác phòng của operator, công cụ theo phạm vi lượt và các adapter kết nối cục bộ. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Quyền đọc control-plane, sửa chữa hạn chế và các thao tác diễn tập chỉ dành cho máy |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (đọc); operator/admin (nạp dữ liệu) |

Khả năng tham gia cụm được cung cấp trên các controller, worker và daemon độc lập:

| Tệp | Service id (Netron) | Phương thức | Cổng vai trò |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | đọc có xác thực và hạ cấp quản trị viên |

Cùng với supervisor lõi:

| Tệp | Service id | Phương thức | Cổng vai trò |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | hỗn hợp — xem [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon cung cấp facade metrics được bảo vệ theo vai trò và import dịch vụ health của Titan:

| Tệp | Service id | Phương thức | Cổng vai trò |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Quyền đọc viewer/control-plane (bao gồm `getStorageStatus`); operator/control-plane cho `flush`; admin cho `cleanup` và `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` và `ready` công khai, 5 phương thức chi tiết yêu cầu quyền đọc control-plane |

`OmnitronMetrics` yêu cầu phân quyền cho mọi phương thức. Sử dụng `omnitron doctor` để kiểm tra những phương thức chẩn đoán nào một daemon cụ thể đang mở ra cho kết nối chưa xác thực. Lệnh này báo cáo phạm vi phơi bày quan sát được dưới dạng `auth.anonymous-surface`.

## Quy ước đặt tên {#naming-convention}

Hầu hết các service id sử dụng dạng PascalCase `Omnitron<Subsystem>` và không có
hậu tố phiên bản. `Health@1.0.0` là ngoại lệ và sẽ không
bị đổi tên: id này là dạng có phiên bản riêng của Netron, được
`@omnitron-dev/titan-health` khai báo cho mọi ứng dụng import
module này, nên omnitron không có quyền thay đổi nó. Hãy truy vấn kèm theo cả hậu tố này.

## Danh sách `availableServices` chứa gì {#what-availableservices-lists}

Khi một lệnh `query_interface` thất bại, daemon sẽ ghi log các id mà nó hiện có.
Danh sách đó là một **tập cha** của trang này: các ứng dụng được quản lý tự đăng ký
dịch vụ của riêng chúng vào cùng registry của Netron. Một ứng dụng có thể
đăng ký `TransformWorker` song song với các dịch vụ của chính daemon.
Sự xuất hiện của một tên trong danh sách đó không chứng tỏ đó là dịch vụ của daemon, và việc nó vắng mặt
trên trang này cũng không phải là dấu hiệu thiếu sót.

Truy vấn các dịch vụ thông qua cơ chế interface tiêu chuẩn của Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI và ứng dụng web thực hiện chính xác điều này ở tầng bên dưới. Các client interface
định kiểu mạnh được phát hành từ subpath `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); các dịch vụ khác có thể được truy vấn
không định kiểu thông qua `queryInterface(serviceId)`.

## Tóm tắt từng dịch vụ {#per-service-summary}

Mỗi mục con liệt kê các phương thức bạn có thể gọi trực tiếp. Để xem đầy đủ
kiểu tham số và kiểu trả về, hãy tham khảo `src/services/<name>.rpc-service.ts`
cùng các kiểu `src/shared/dto/` mà tệp đó import.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Quy tắc cảnh báo và phân phối thông báo cho các ngưỡng do operator định nghĩa (chỉ số
vượt giá trị, ứng dụng bị crash N lần, v.v.).

| Phương thức | Tác dụng |
| ------ | ------ |
| `getRules()` | Tất cả quy tắc cảnh báo |
| `createRule(...)` | Định nghĩa quy tắc mới |
| `updateRule({id, expectedRevision?, ...})` | Cập nhật một phần quy tắc (tùy chọn `expectedRevision` giúp bảo vệ trước các chỉnh sửa đồng thời) |
| `deleteRule({id, expectedRevision?})` | Xóa một quy tắc (`AlertRuleTarget` kèm tùy chọn `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Các sự kiện cảnh báo đã kích hoạt |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Đánh dấu đã xác nhận tiếp nhận |
| `getActiveAlerts({limit?, inboxFor?})` | Các cảnh báo đang kích hoạt và chưa được xử lý (truyền `inboxFor` để chiếu trạng thái đã đọc theo từng người dùng) |
| `markNotificationsRead({inboxFor, ids})` | Lưu trạng thái xác nhận đã đọc hộp thư cảnh báo theo từng người dùng (`viewer`+) |
| `getSummary()` | Số liệu tổng hợp (open / acknowledged / resolved) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Xác thực người dùng, quản lý phiên, cấp phát JWT.

| Phương thức | Tác dụng |
| ------ | ------ |
| `signIn(credentials)` | Bắt đầu một phiên; trả về JWT + session id |
| `validateToken({token})` | Xác thực JWT; trả về các claim |
| `validateSession({sessionId})` | Xác thực một session id |
| `refreshSession({sessionId})` | Gia hạn thời hạn của phiên |
| `signOut({sessionId})` | Hủy phiên |
| `getActiveSessions()` | Liệt kê các phiên đang hoạt động của chính người gọi |
| `changePassword({oldPassword, newPassword})` | Tự đổi mật khẩu |

`signIn`, `validateToken`, `validateSession`, `refreshSession` và
`signOut` đều ở chế độ `allowAnonymous` (session id / token đóng vai trò là
thông tin xác thực). `getActiveSessions` và `changePassword` sử dụng
`@Public({ auth: true })` — bất kỳ người gọi đã xác thực nào, thao tác trên
chính danh tính của mình (không giới hạn chỉ dành cho admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Sao lưu, khôi phục và lập lịch cơ sở dữ liệu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Sao lưu một lần cho một cơ sở dữ liệu |
| `createArtifactBackup({project, stack, kind, bucket?})` | Sao lưu `storage-objects` (chỉ định bucket tường minh) hoặc `tor-keys` của một stack |
| `createAllBackups(...)` | Sao lưu mọi cơ sở dữ liệu đã đăng ký |
| `createFullBackup(...)` | Sao lưu toàn bộ bao gồm cả trạng thái ngoài cơ sở dữ liệu |
| `listBackups({database?})` | Liệt kê các bản sao lưu hiện có |
| `restoreBackup({backupId, operationId?})` | Khôi phục từ một bản sao lưu |
| `deleteBackup({backupId})` | Xóa một tệp sao lưu |
| `setSchedule({database, cron})` | Cấu hình sao lưu định kỳ |
| `getSchedule({database})` | Đọc lịch trình hiện tại |
| `listSchedules()` | Mọi lịch trình đã cấu hình |
| `getBackupStatus()` | Hạn mức truyền tải cơ sở dữ liệu hiệu lực, kết quả lịch trình, lần chạy kế tiếp và phạm vi bao phủ theo stack |
| `removeSchedule({database})` | Xóa một lịch trình |
| `listOperations()` | Biên nhận sao lưu và khôi phục đang chờ xử lý, bao gồm các bản sao lưu chưa rõ kết quả đã được xem xét |
| `getOperation({id})` | Đọc biên nhận thao tác được lưu giữ, hoặc `null` nếu không tồn tại |
| `cancelOperation({id, revision})` | Yêu cầu hủy đúng phiên bản thao tác đã được xem xét |
| `reconcileOperation({id, revision})` | Kiểm tra bằng chứng thực thi được lưu giữ sau khi mất quyền sở hữu backend; không bao giờ chạy lại hiệu ứng thao tác |
| `acknowledgeUnknownBackup({id, revision, reason})` | Ghi nhận quyết định của quản trị viên cho phép tạo bản sao lưu mới trong khi vẫn giữ nguyên kết quả chưa xác định và hạn chế khôi phục; có từ phiên bản 0.4.13 |

Được điều khiển bởi các lệnh `omnitron backup`. Các thao tác đọc (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) yêu cầu quyền
`viewer`; mọi thao tác thay đổi dữ liệu đều yêu cầu `admin`.

Mỗi operation ID định danh cho một lần thử;
việc tái sử dụng ID đó sẽ không thực thi lại quá trình sao lưu hoặc khôi phục. Hãy đọc biên nhận mới nhất
trước khi hủy hoặc đối soát: nếu revision đã thay đổi, yêu cầu sẽ bị từ chối. Thao tác hủy
có thể trả về `cancelling` hoặc `unknown` trong khi việc hoàn tất chưa được xác nhận, và không
hoàn tác các ghi dữ liệu cơ sở dữ liệu đã được áp dụng bởi quá trình khôi phục. Quá trình đối soát quan sát
tài nguyên thực thi đã được ghi nhận; nó không thể suy đoán thành công từ việc một tiến trình biến mất hay
chạy lại một thao tác chưa được xác nhận. Việc xem xét của quản trị viên ghi lại tác nhân đã xác thực
và đúng revision; nó không chứng nhận tính hợp lệ của tệp lưu trữ hay dừng bộ thực thi. Xem
[xem xét bản sao lưu chưa xác định](./cli.md#backup-unknown-review) để biết cơ chế chấp nhận trực tuyến/ngoại tuyến
và yêu cầu về runtime tương thích.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Truy cập tương thích tới các bản ghi thao tác theo từng ứng dụng cũ.

| Phương thức | Tác dụng |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Từ chối: sử dụng quy trình triển khai bản phát hành/stack |
| `rollback({app, deployedBy?})` | Từ chối trước mọi thay đổi; chọn bản phát hành trước đó thông qua quy trình stack |
| `getHistory({app?, limit?})` | Các bản ghi thao tác cũ được giữ lại; nhãn không phải là bằng chứng artifact |
| `listDeployableApps()` | Danh sách rỗng: không có trình thực thi artifact theo từng ứng dụng nào được cài đặt |

Các nhãn chiến lược lịch sử được giữ lại như những yêu cầu đã ghi nhận, không phải bằng chứng của một đợt triển khai đã thực hiện.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Khám phá các mục tiêu do Omnitron quản lý trên Docker và SSH.

| Phương thức | Tác dụng |
| ------ | ------ |
| `discoverContainers()` | Quét Docker cục bộ |
| `discoverNodes({hosts})` | Quét SSH trên các host được chỉ định |
| `scanAll()` | Quét kết hợp |

Được sử dụng bởi `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus sự kiện liên tiến trình qua Netron. Webapp đăng ký tại đây để
cập nhật giao diện người dùng trực tiếp.

| Phương thức | Tác dụng |
| ------ | ------ |
| `subscribe({channels, ...})` | Đăng ký một trình theo dõi; trả về `subscriberId` |
| `unsubscribe()` | Hủy đăng ký thuộc quyền sở hữu của kết nối đang gọi |
| `getStats()` | Số lượng trình theo dõi |

Cả ba phương thức đều cho phép viewer. Việc phát hành sự kiện mang tính nội bộ trong daemon.

Các hằng số kênh có kiểu và payload sự kiện được xuất từ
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

Các thao tác fleet liên nút: đăng ký nút, rút tải (drain), thiết lập vai trò.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listNodes()` | Tất cả các nút đã đăng ký |
| `getNode({nodeId})` | Kiểm tra một nút |
| `getSummary()` | Tổng hợp trạng thái sức khỏe / số lượng |
| `registerNode(registration)` | Thêm một nút vào fleet |
| `removeNode({nodeId})` | Xóa |
| `setRole({nodeId, role})` | Nâng cấp / hạ cấp vai trò của một nút |
| `drainNode({nodeId})` | Đặt lệnh giữ phân bổ endpoint (`{ success, drainRevision }`); các tiến trình đang chạy vẫn tiếp tục hoạt động |
| `resumeNode({nodeId, drainRevision})` | Xóa lệnh giữ phân bổ khi nút có heartbeat mới (`<= 30s`) và khớp `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Xóa lệnh giữ phân bổ trên một nút ngoại tuyến và đánh dấu nó là ngoại tuyến (`admin`) |

Các thao tác đọc (`listNodes`, `getNode`, `getSummary`) kiểm tra quyền trên `viewer`;
cập nhật danh mục và lệnh giữ phân bổ (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
trên `operator`; `releaseOfflineNode` yêu cầu quyền `admin`. Bộ lập lịch ghi nhận trạng thái hoạt động cục bộ dựa trên bản đăng ký của chính nó.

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
| `getState()` | Toàn bộ trạng thái hạ tầng (container, env, mạng) |
| `listContainers()` | Tất cả container được quản lý |
| `getConnectionInfo({service})` | Host / port / thông tin xác thực đã phân giải cho một dịch vụ logic |
| `getContainerLogs({container, tail?})` | Xem phần cuối nhật ký của một container |
| `startContainer({container, expectedContainerId?})` | Khởi động một container được quản lý (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Dừng một container được quản lý (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Xóa một container được quản lý (`ManagedContainerTarget`) |
| `reviewStack` | Kiểm tra hạ tầng stack hiện có để bảo toàn mà không đối soát lại nó |
| `provisionStack` / `inspectHostServices` | Đối soát hoặc kiểm tra hạ tầng trên host đang thực thi |
| `observeHostStartup` | Thăm dò các đơn vị host được chọn mà không đọc dòng lệnh, nhật ký hoặc thông tin xác thực |
| `selectGatewayModule` | Xác minh và chọn mô-đun Lua đã rà soát trên gateway được giữ lại trong trạng thái dừng phía bên nhận |
| `configureHostIngress` / `getHostIngress` | Cấu hình quyền sở hữu ingress hoặc đọc trạng thái đã cấu hình/quan sát |
| `checkHostIngress` / `validateHostIngress` | Kiểm tra thay đổi đề xuất và xác thực đầu vào phát hành |
| `applyHostIngress` / `removeHostIngress` | Phát hành hoặc xóa ingress của một chủ sở hữu kèm kiểm tra thế hệ (generation) |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Khôi phục chủ sở hữu hoặc hoàn tác việc tiếp quản bằng thế hệ dự kiến |
| `recoverHostIngress` | Khôi phục quá trình phát hành ingress bị gián đoạn |
| `observeStorage` / `storageActivity` | Đọc ngưỡng dự phòng lưu trữ cục bộ, giới hạn mount và các đặt chỗ theo lô lưu trữ đang hoạt động/tạm dừng (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Kiểm tra, đặt chỗ, gửi và quyết toán các phiếu lô lưu trữ bộ điều khiển có giới hạn (`CONTROL_PLANE_ROLES`); hỗ trợ `observedSettlement: true` trên `StorageBatch`/`StorageReservation` và quyết toán mới sau khi ghi thông qua `settleStorage({ ticket, outcome, snapshot? })` |

Viewer có thể đọc danh mục và nhật ký. Việc khởi động, dừng và xóa container
yêu cầu quyền operator hoặc administrator. Chi tiết kết nối, cấp phát, kiểm tra
host và lựa chọn gateway cho phép operator, administrator và các máy đã xác thực.
Cấu hình ingress, hoàn tác tiếp quản và khôi phục yêu cầu `admin` hoặc
`service_role`. Thông tin xác thực dịch vụ chỉ cấp quyền cho các phương thức cho phép nó.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Tích hợp Kubernetes.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Liệt kê các pod |
| `getPod({name, namespace?})` | Một pod |
| `deletePod({name, namespace?})` | Xóa pod |
| `getPodLogs({name, namespace?, tail?})` | Xem phần cuối nhật ký |
| `listDeployments({namespace?})` | Liệt kê các deployment |
| `scaleDeployment({name, replicas, namespace?})` | Điều chỉnh quy mô |
| `restartDeployment({name, namespace?})` | Khởi động lại cuốn chiếu |
| `listServices({namespace?})` | Liệt kê các service |
| `execInPod({pod, command, namespace?})` | Chạy lệnh trong pod |

Được điều khiển bởi `omnitron k8s ...`. Mọi phương thức đều yêu cầu quyền `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Truy vấn + truyền trực tiếp nhật ký.

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc nhật ký |
| `getLogStats()` | Kích thước nhật ký theo ứng dụng + thống kê xoay vòng |
| `getIngestionStats()` | Tổng số đã nạp / bị loại bỏ và độ sâu bộ đệm |
| `streamLogs({app?, level?, search?, tail?, since?})` | `tail` mục gần nhất, cũ nhất trước (mặc định 100) |
| `readLocalLaunchLogs({app, ...})` | Đọc các tệp khởi chạy stdout/stderr cục bộ (`service_role`) |

`omnitron logs` gọi `queryLogs` hoặc `streamLogs`. Lưu ý bộ lọc toàn
văn là `search`, không phải `grep`, và `streamLogs` là một thao tác
thăm dò — nó trả về một trang kết thúc tại thời điểm hiện tại, không giữ
mở một kết nối đăng ký.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Sử dụng `OmnitronNodes` để kiểm tra một máy đã đăng ký, xem lịch sử sức khỏe hoặc quản lý phần mềm của nó. Xem [Phân phối và khôi phục Linux](./cluster.md#linux-system-delivery) để biết thứ tự các thao tác.

| Nhóm phương thức | Các phương thức |
| --------------- | ------- |
| Danh mục | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kiểm tra | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Lịch sử | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Khác | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon từ xa | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh và dữ liệu đo từ xa | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Sửa chữa lịch sử (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Thao tác gói (bundle) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Diễn tập gửi cảnh báo](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Khôi phục giai đoạn thụ động | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Phân phối và kích hoạt hệ thống | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Nâng cấp | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Triển khai backend được quản lý | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Bao gồm cơ chế thanh thời gian hoạt động (uptime-bar) mà webapp sử dụng để vẽ
các thanh khả dụng màu xanh lá/vàng/đỏ.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Tự động hóa Xec và shell, được dùng chung bởi Console, CLI và MCP cục bộ. Từ Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` và các ID lượt chạy ổn định do bên gọi tạo đều dùng chung một hợp đồng thực thi bền vững. Tất cả phương thức đều yêu cầu quyền `admin`; phiên của người dùng thật được xác thực lại tại ranh giới dịch vụ. Các thao tác thay đổi trạng thái phải ghi lại ý định kiểm toán trước khi có hiệu lực.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createPipeline(definition)` | Định nghĩa một pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Thay thế có điều kiện định nghĩa đã rà soát, giữ nguyên ID và lịch sử chạy của nó |
| `getPipeline({id})` | Đọc một pipeline, bản sửa đổi (revision) của nó và khả năng cập nhật có điều kiện |
| `listPipelines()` | Liệt kê tất cả các định nghĩa đã đăng ký |
| `listWorkspace({project, stack?, limit?})` | Trả về các định nghĩa và tóm tắt lượt chạy lịch sử cho không gian làm việc đã chọn. Các định nghĩa sử dụng mục tiêu hiện tại của chúng và các lượt chạy sử dụng mục tiêu được ghi nhận lúc tiếp nhận. |
| `deletePipeline({id})` | Xóa một pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Lưu trữ bền vững một yêu cầu ổn định mà không thực thi nó |
| `startRun({runId, expectedDigest, params?})` | Tiếp nhận yêu cầu đã rà soát một lần, hoặc khôi phục biên nhận hiện có của nó |
| `resumeRun({runId, expectedDigest, params?})` | Tiếp tục điểm kiểm tra đã rà soát, bảo toàn phần việc đã hoàn thành và chặn các tác động chưa chắc chắn |
| `reconcileRun({runId})` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối chạy, giữ nguyên trạng thái hội tụ mục tiêu hoặc kết quả chưa rõ |
| `executePipeline({runId, id, expectedRevision, params?})` | Chuẩn bị và bắt đầu thông qua cùng hợp đồng ID lượt chạy ổn định |
| `cancelRun({runId})` | Yêu cầu hủy và chờ lượt thực thi thuộc quyền sở hữu |
| `getRunStatus({runId})` | Một lượt chạy kèm đầu ra theo từng bước và chẩn đoán có giới hạn |
| `listRuns({pipelineId?, limit?})` | Tóm tắt lịch sử có giới hạn; loại trừ đầu ra của bước và tham số |
| `inspectPhysicalRestore({project, stack, ...})` | Kiểm tra buổi diễn tập khôi phục PostgreSQL vật lý và bằng chứng đã ghi nhận của nó |

Xem [Tự động hóa Xec](./automation.md) để biết giới hạn thực thi, rà soát bản sửa đổi, hủy bỏ và khôi phục lỗi. Một bước `kind: "release"` mang theo một `PipelineReleaseTarget`: dự án đã đăng ký, stack, ứng dụng, danh tính artifact nguồn tạo và điểm vào đã biên dịch tương đối theo gói. Chủ sở hữu thường trú đã xác minh cung cấp tệp thực thi. Các bản ghi `PipelineReleaseExecution` theo từng lần thử giữ bằng chứng cài đặt và chủ sở hữu quan sát được tách biệt khỏi định nghĩa đã lưu. Xem [các bước phát hành được ghim](./automation.md#execute-a-pinned-release). Một tiến trình con không phải là sandbox cho mã agent không đáng tin cậy.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` chỉ dành cho quản trị viên (`admin`): phương thức này thu thập các khai báo bootstrap trong các tiến trình con có giới hạn và lưu trữ bền vững snapshot thành công gần nhất. Nó trả về `refreshed` cùng `failures` theo từng ứng dụng, đồng thời giữ lại metadata trước đó nếu xảy ra lỗi. Các phương thức phía viewer như `getTopology` và `getTopologyWorkspace` báo cáo nguồn khai báo, thời điểm thu thập và cảnh báo độ phủ mà không import mã bootstrap. Xem [độ phủ khai báo](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` là một thao tác tường minh ở quyền viewer. Nó so sánh các giá trị băm và số byte của archive được lưu giữ với release catalog, báo cáo các entry point đã cài đặt bị chỉnh sửa cùng metadata bản dựng của framework, và không bao giờ tạo launch receipt. Phương thức tương ứng trên node là `OmnitronDaemon.inspectInstalledArtifacts({ names })` chấp nhận các khóa kiểm kê chủ sở hữu chuẩn hóa (canonical owner inventory keys) và cho phép người đọc là con người cũng như danh tính dịch vụ cụm đã được xác thực. Cả hai đều chỉ đọc, có giới hạn và không nằm trong luồng polling trạng thái. Xem [bằng chứng bản phát hành](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` là một thao tác ở quyền viewer. Nó trả về các bước kiểm tra điều kiện tiên quyết có gắn dấu thời gian, các thay đổi dự kiến và phần độ phủ chưa được xác minh tường minh mà không cần cấp phát tài nguyên hay import bootstrap của ứng dụng. Tên cấu hình đã import phân giải về cùng phạm vi runtime như Start; báo cáo giữ nguyên tên công khai của dự án và stack. Các lượt đọc đồng thời sẽ dùng chung một phiên kiểm tra đang chạy. Xem [mức độ sẵn sàng trước khi khởi chạy](./console.md#stacks).

Registry của dự án và stack cung cấp các kiểm tra bản phát hành, thao tác tài khoản, quyền sở hữu hạ tầng và biên nhận vòng đời theo từng node.

| Danh mục phương thức | Phương thức |
| --------------- | ------- |
| Dự án | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Ứng dụng dự án và topology | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Không gian làm việc đích | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Kiểm kê stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Vòng đời | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Quyền sở hữu hạ tầng | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Cấu hình host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Tài khoản stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Dừng và tiếp tục trên node nhận | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Định tuyến và bàn giao trên node nhận | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Phân bổ vị trí | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Chuẩn bị bản phát hành | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration và khôi phục | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Triển khai | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` và `migrateRelease` (chỉ dành cho admin) xem xét và chạy các migration bản phát hành cục bộ đã chuẩn bị dựa trên các binding PostgreSQL được giữ lại cùng sổ cái theo từng chương trình (bị từ chối bởi `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (chỉ dành cho admin) gắn các bộ đếm lượt thử dùng một lần trên controller cho việc điều phối bản phát hành có thể tiếp tục lại, và `checkRelease`/`deployReviewedRelease` chấp nhận `applicationChange` (`{ add }` hoặc `{ returnOf }`) khi dùng `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
chỉ dành cho admin. Khi không có `review`, phương thức này xem trước thao tác tải lại gateway trên cây làm việc cục bộ
cho một thay đổi `lua/*.lua` duy nhất giữa hai Git commit 40 ký tự phân biệt
trên checkout đã mount và container được giữ lại (`operation: 'reload'` hoặc
`'adopt'`). Truyền `retainedStop` (UUID v4 viết thường của lần dừng
`--keep-infrastructure` đã hoàn tất hiện tại trên một stack cục bộ đang bị vô hiệu hóa) sẽ xem xét một cold
checkout gateway mà không khởi chạy ứng dụng (`savedStart: null`,
`launch: 'separate-review-required'`). Truyền digest `review` SHA-256 dài 64 ký tự được trả về
sẽ áp dụng chính xác chuyển đổi đó và ghi kiểm toán
`project.infrastructure.reload-gateway` (bao gồm cả `retainedStop` nếu có)
mà không ghi lại đường dẫn cục bộ, nội dung tệp hay quan sát từ worker.

`reviewGatewayPreparation` và `retryPublishedApplications` (cả hai đều chỉ dành cho admin)
điều phối quá trình khôi phục đã được xem xét sau khi một lượt tải lên gateway trực tiếp bị từ chối.
`reviewGatewayPreparation` xác minh cả hai cây ứng dụng đã cài đặt, bộ chọn trực tiếp (direct
selector), thế hệ đang phục vụ và bằng chứng từ chối dưới một host lease, trả về
`{ gatewayReview }`. Truyền `gatewayReview` vào `retryPublishedApplications`
sẽ thực hiện một lần thử lại chỉ phần tĩnh duy nhất mà không cài đặt lại ứng dụng, không thay đổi
bộ chọn hay tải lại gateway.

`updateProject({ name, path })` thay đổi vị trí đã đăng ký nhưng vẫn giữ nguyên
tên dự án, lịch sử đăng ký, thiết lập các stack được bật và workspace namespace.
Tên cơ sở của thư mục (basename) không phải là yêu cầu đổi tên. Hãy dừng các stack đang chạy/đang khởi chạy trước khi
di chuyển dự án sang thư mục bản phát hành khác. Cấu hình sẽ được tải lại từ
đường dẫn mới ở lần khởi chạy tiếp theo. Đường dẫn bị từ chối sẽ giữ nguyên thông tin đăng ký như cũ.
Hãy sử dụng thư mục bản phát hành bất biến cho các bản cập nhật; nếu không, symlink `current` có thể thay đổi
sẽ khiến định nghĩa tiến trình và danh tính gói đã cài đặt không khớp nhau.

Vai trò: tất cả các thao tác đọc (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) được kiểm soát ở quyền
`viewer`; `startStack`, `stopStack` và `resumeInstalledStack` ở quyền `operator`; các thao tác CRUD dự án
(`addProject`, `updateProject`, `removeProject`) và CRUD stack
(`createStack`, `deleteStack`) ở quyền `admin`. Các thao tác thay đổi mục tiêu (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) cũng yêu cầu quyền `admin`. Chúng lưu trữ bền vững ý định mục tiêu,
không phải cấu hình triển khai thực thi được. Xem [giao ước không gian làm việc](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` và
`stopStack({ project, stack, review?, keepInfrastructure? })` dùng chung một chế độ boolean nghiêm ngặt.
Nếu bỏ qua hoặc đặt là `false`, các container của stack sẽ bị xóa sau khi ứng dụng
dừng; `true` giữ lại các container đó và quyền sở hữu của chúng. Chuỗi, số và `null` là
không hợp lệ. Chế độ này là một phần của review digest, node plan và cluster permit đã ký;
việc chuyển đổi chế độ sẽ làm mất hiệu lực của lượt xem xét. Biên nhận giữ lại đã xác nhận ghi nhận
`keepInfrastructure: true`, `keptContainers` và danh sách `removedContainers` rỗng.
Trường công khai `stopOperation.keepInfrastructure` mang chế độ đã chọn xuyên suốt các lần tải lại trang
và backend. Việc giữ lại hạ tầng bảo toàn lựa chọn bản phát hành nhưng vô hiệu hóa khả năng tự động
khởi chạy ứng dụng, giống như một lần dừng hoàn toàn. Nó không bổ sung đường dẫn thực thi riêng cho quản trị viên
hay cấp quyền thay đổi dữ liệu cho viewer.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD secret được mã hóa.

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

Đồng bộ hóa trạng thái liên daemon (giữa dịch vụ với dịch vụ, dùng trong
chế độ cluster).

| Phương thức | Tác dụng |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Lấy dữ liệu đồng bộ đang chờ |
| `issueAlertDrill()` | Đưa một sự cố kiểm thử có đánh dấu vào hàng đợi trên worker cho controller đã xác thực |
| `inspectAlertDrill(ticket)` | Đọc bằng chứng từ worker cho ticket gốc. Cả hai phương thức diễn tập đều yêu cầu `service_role`. |
| `ackDrained({ids})` | Xác nhận những gì bên gọi đã tiếp nhận bền vững |
| `getSyncStatus()` | Trạng thái đồng bộ hiện tại |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Đọc một trang giới hạn các metric lịch sử được lưu giữ; yêu cầu danh tính admin hoặc service |
| `acknowledgeReconciliation({proofs})` | Tất toán bằng chứng được lưu giữ dựa trên các bằng chứng cơ sở dữ liệu gắn với payload (chỉ danh tính service) |

`drainBuffer` và `readUnverifiedMetrics` chấp nhận quản trị viên và các máy đã xác thực. Chỉ `service_role` mới có thể xác nhận một batch đã rút hoặc tất toán bằng chứng lịch sử. Quản trị viên kiểm tra và sửa chữa các bản ghi thông qua `OmnitronNodes.reconcileNodeMetrics` trên controller. Kiểm tra là hành vi mặc định. Truyền `restore: true` để sửa chữa. Controller gắn mỗi batch với kết nối node đã xác thực của nó. Tất cả các vai trò đọc của Console và máy đã xác thực đều có thể gọi `getSyncStatus`.

Sao chép trong môi trường production sử dụng kết nối mesh đã xác thực của master để kéo
các batch `drainBuffer` từ từng slave. Master tiếp nhận một batch trước khi gọi
`ackDrained`; các mục đang chờ vẫn sẵn sàng để thử lại cho đến khi được xác nhận.
Các mục bị từ chối vẫn ở trạng thái chờ. Các mục bị loại bỏ vĩnh viễn được ghi nhật ký dưới dạng
lỗi và được xác nhận tường minh.

Khi chẩn đoán quá trình sao chép, hãy kiểm tra các mục đang chờ, lần xác nhận
gần nhất, khả năng kết nối tới node và nhật ký mesh.
Kết quả đo không khả dụng đồng nghĩa với trạng thái chưa xác định, không phải hàng đợi tồn đọng rỗng.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Kiểm kê host.

| Phương thức | Tác dụng |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU, bộ nhớ, mount, giao diện mạng ngoài, container và daemon đang chạy của host. Một lượt đọc mới sẽ chờ một đợt thu thập dùng chung khi snapshot lưu đệm đã cũ; truyền `{ fresh: true, section: 'disks' }` để lấy `DiskSnapshot` gọn nhẹ. |

Ứng dụng web sử dụng phương thức này cho thẻ thông tin host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Phương thức | Vai trò | Tác dụng |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Thống kê relay cho các trình đọc được ủy quyền và các peer máy trên master |
| `previewReset({ scope })` | `admin` | Xem trước kích thước bảng bị ảnh hưởng (`TelemetryResetPreview`) và cấp một UUID duyệt dùng một lần có hiệu lực trong 2 phút |
| `resetHistory({ scope, review })` | `admin` | Xác minh bản duyệt được ràng buộc, cắt ngắn (truncate) các bảng đã chọn và ghi nhận biên nhận kiểm toán `telemetry.reset` trong cùng một giao dịch (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Tra cứu `TelemetryResetResult` đã ghi nhận (hoặc `null`) sau khi bị mất phản hồi xác nhận |

Các worker sử dụng giao thức `OmnitronSync` đã xác thực để nhân bản log và metric; một controller sẽ xác nhận dữ liệu đã được ghi nhận (xem
[bằng chứng nhân bản](./cluster.md)).

Các thao tác đặt lại yêu cầu một PostgreSQL controller đã bật lưu trữ kiểm toán (các worker/slave và các daemon chỉ dùng SQLite sẽ từ chối chúng). Mỗi bản duyệt được ràng buộc với `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`), và danh tính cơ sở dữ liệu/bảng (`oid` và `pg_relation_filenode`) của người gọi, hết hạn sau 120 giây và được tiêu thụ trước khi quá trình thực thi cơ sở dữ liệu bắt đầu.

Các DTO dùng chung và trình bảo vệ kiểu khi chạy được xuất từ
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` và `isTelemetryResetResult`.
Xem [`omnitron telemetry reset`](./cli.md#telemetry-reset) và
[Đặt lại lịch sử telemetry](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Các controller, worker và daemon độc lập báo cáo sự tham gia của chúng. Một controller đã đăng ký tham gia sẽ báo cáo thêm lease PostgreSQL của mình.

| Phương thức | Tác dụng |
| --- | --- |
| `getClusterState()` | Quyền hạn, lý do, epoch bền vững, độ mới của lease, leader được quan sát và số lượng peer |
| `stepDown()` | Tự hạ cấp cục bộ và giải phóng epoch của controller này |
| `isLeader()` | Nút này có đang nắm giữ một lease mới đã được xác nhận hay không |

Mọi thao tác đọc đều yêu cầu quyền viewer/operator/admin hoặc một danh tính dịch vụ control-plane.
Thao tác hạ cấp (`stepDown`) yêu cầu quyền quản trị viên (`admin`). Các phương thức bỏ phiếu và heartbeat ẩn danh trước đây đã bị loại bỏ. Một quan sát về lease không phải là cơ chế rào chắn cho các tác động từ xa; xem [điều phối cụm](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Thu thập và truy vấn distributed trace.

| Phương thức | Tác dụng |
| ------ | ------ |
| `ingestSpan(span)` | Đẩy một span đơn lẻ |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Lấy một trace |
| `queryTraces(filter)` | Lọc theo service / operation / duration / tags / khoảng thời gian |
| `getServiceMap()` | Cấu trúc liên kết gọi dịch vụ (service-call topology) được suy xuất |

## Tóm tắt vai trò xác thực {#auth-role-recap}

| Vai trò     | Thành viên                         | Quyền hạn điển hình |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Kiểm tra chỉ đọc |
| `operator`  | `operator`, `admin`                | Vòng đời + mở rộng quy mô |
| `admin`     | Chỉ `admin`                        | Thực thi tùy ý, tự động hóa, SSH, tắt hệ thống, secrets, thay đổi vai trò |
| ẩn danh     | bất kỳ ai có quyền truy cập socket | `ping` và các endpoint đăng nhập/phiên công khai |

Các phương thức trên cùng một dịch vụ có thể có yêu cầu vai trò khác nhau:
- `OmnitronAuth.signIn` là ẩn danh;
  `OmnitronAuth.getActiveSessions` yêu cầu bất kỳ người gọi đã xác thực nào
  (`@Public({ auth: true })`), hoạt động trên danh tính của chính người gọi
  — không giới hạn riêng cho admin.
- `OmnitronProject.listProjects` dành cho viewer;
  `OmnitronProject.startStack` dành cho operator; `OmnitronProject.deleteStack`
  dành cho admin.

## Truy vấn dịch vụ từ mã nguồn của bạn {#querying-a-service-from-your-code}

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

Đoạn mã tương tự cũng hoạt động với một daemon từ xa bằng cách đổi URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` cũng xuất các hàm hỗ trợ
control-plane dùng chung bao gồm `isLostRpcAcknowledgement` (phân biệt giữa
việc mất kết nối vận chuyển không rõ ràng với sự từ chối RPC đã được xác nhận), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` và
`projectStarterOptions`.

### Khai báo bootstrap chỉ nhận yêu cầu — `defineRequestOnly` {#define-request-only}

Khi một artifact bootstrap đã niêm phong phải chấp nhận các yêu cầu trên một độ lệch cổng đã dịch chuyển
trong khi trì hoãn các tác vụ nền có tác dụng phụ cho đến khi được xác minh rõ ràng,
hãy xuất định nghĩa của nó bằng `defineRequestOnly(input, spec)` từ
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Hàm này
lọc bỏ các module chỉ chạy nền không có cổng lắng nghe hoặc cấu trúc liên kết lộ ra ngoài,
áp dụng `spec.portOffset`, và niêm phong các lifecycle hook để các trình đọc metadata và
chủ sở hữu tiến trình thông thường không thể vô tình khởi chạy các worker bị trì hoãn.

## Các mẫu thiết kế cần tránh {#anti-patterns}

- **Gọi các phương thức thay đổi trạng thái qua public TCP plane mà không có
  RBAC.** Các phương thức cấp operator làm thay đổi trạng thái ứng dụng — chỉ lộ chúng
  sau lớp xác thực phù hợp.
- **Thực hiện các lời gọi chạy lâu qua RPC.** Một số phương thức (triển khai, khôi phục
  bản sao lưu) có thể chạy hàng phút — hãy ưu tiên mô hình fire-and-forget
  (khởi chạy tác vụ; thăm dò trạng thái) thay vì giữ một kết nối RPC kéo dài.
- **Gửi telemetry chưa xác thực tới daemon.** Các worker được quản lý giữ lại các mục nhân bản trong outbox của chúng. Hãy giám sát việc phân phối thông qua nút đã đăng ký và các biên nhận lưu trữ bền vững của nó.
- **Coi `OmnitronSync` như một API công khai.** Đây là cơ chế nội bộ giữa daemon với
  daemon. Cấu trúc của nó có thể thay đổi giữa các bản phát hành mà không cần
  báo trước.

## Dịch vụ phát hành và kiểm toán {#release-and-audit-services}

`OmnitronRelease` cung cấp `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` và
`deployments`. Các operator có thể sử dụng `previewTests` để kiểm tra danh sách kiểm thử được chọn tại
bản sửa đổi dự án được yêu cầu trước khi bắt đầu build. `prune` (chỉ dành cho admin) chấp nhận
phạm vi `project` tùy chọn, bảo vệ các lựa chọn stack đang hoạt động (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, và bằng chứng worker hoặc
consumer) cùng với lịch sử kiểm toán, từ chối cờ kế thừa `apply: true`, và yêu cầu
mã băm `review` dạng hex 64 ký tự do bản xem trước trả về trước khi xóa các artifact. Quá trình thực thi build và trạng thái artifact được tách biệt khỏi lịch sử triển khai. Xem [Phát hành và xác minh](./releases.md) để biết quy trình làm việc.

`OmnitronAudit` cung cấp `available` và `list`, cả hai đều giới hạn cho quản trị viên.
Hãy kiểm tra tính khả dụng trước khi diễn giải một kết quả rỗng là bằng chứng cho thấy không có
thao tác nào diễn ra. Nhật ký kiểm toán ghi lại người đã yêu cầu các thay đổi control-plane
và kết quả của chúng.

## Quản trị Console và SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Xem [Quyền truy cập Console](./access.md) để biết về giao dịch, kiểm toán và thu hồi quyền.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Xem [Không gian làm việc SSH](./terminal.md) để biết về quyền sở hữu, xác minh host và I/O nhị phân có giới hạn. Cả hai dịch vụ đều được đăng ký trên một master; chúng không phải là các API quản lý người dùng của ứng dụng.

## Các phương thức dịch vụ daemon bổ sung {#additional-daemon-service-methods}

| Dịch vụ | Các phương thức công khai |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Dịch vụ không gian làm việc tệp {#file-workspace-services}

| Tệp | ID dịch vụ | Phương thức | Cổng kiểm soát vai trò |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | danh tính dịch vụ mesh đã xác thực |

`OmnitronFiles` là API quản trị chỉ có trên master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Mỗi lời gọi đều xác thực lại thẩm quyền của con người; các thao tác thay đổi dữ liệu và đọc nội dung đều yêu cầu ý định kiểm toán.

`OmnitronFileNode.invoke` chạy trên mỗi nút và chỉ chấp nhận giao thức tệp định kiểu v1 cho các peer dịch vụ control-plane đã xác thực. Nó triển khai quyền truy cập cấp hệ điều hành, vùng đệm riêng tư và các biên nhận ghi bền vững. Nó không phải là một RPC proxy cho trình duyệt hoặc ứng dụng. Xem [Không gian làm việc tệp](./files.md).


Các thao tác dừng, tiếp tục, định tuyến và bàn giao phía bên nhận trong `OmnitronProject` chỉ chấp nhận thông tin xác thực máy đã được xác thực.
`stopStack` và `resumeInstalledStack` điều phối chúng thay mặt cho một operator.
Các nút xác minh quyền sở hữu và điều kiện tiếp nhận trước khi áp dụng tác động. Các biên nhận bền vững của chúng
sẵn sàng cho controller truy xuất sau khi xảy ra gián đoạn vận chuyển.

`OmnitronProject` cũng điều phối các migration PostgreSQL bổ sung đã được duyệt
thông qua sáu phương thức (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), ủy quyền việc rào chắn trình ghi
và lưu trữ kết quả bền vững cho dịch vụ `OmnitronPreservedDataOwner` qua Unix-socket
cục bộ độc lập của bên nhận (`serveMigrationDataOwner`
từ `@omnitron-dev/omnitron/recovery-review`). Ngoài ra, `OmnitronFlows`
cung cấp `markNotificationsRead` (và `inboxFor` trên `notifications`) cùng với
`OmnitronAlerts.markNotificationsRead` để đồng bộ hóa biên nhận đã đọc của hộp thư đến riêng tư
qua Netron (`daemon.inbox_changed`). Các thao tác thay đổi container trên
`OmnitronInfra` chấp nhận `ManagedContainerTarget` (`expectedContainerId`) để một
hành động cũ không thể tác động lên một container vừa được tạo lại. Xem
[Migration PostgreSQL bổ sung đã được duyệt](./migrations.md#reviewed-additive-postgres-migrations).

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — dịch vụ `OmnitronDaemon` + mô hình xác thực
- [Kiến trúc](./architecture.md) — nơi các dịch vụ này hoạt động
- [CLI](./cli.md) — hầu hết các lệnh ánh xạ trực tiếp tới một phương thức tại đây
- [Console](./console.md) — ứng dụng web sử dụng chính các dịch vụ này
