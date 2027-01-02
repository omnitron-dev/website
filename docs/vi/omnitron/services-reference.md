---
sidebar_position: 6
id: "vi/omnitron/services-reference"
slug: "/vi/docs/omnitron/services-reference"
title: "Tham chiếu dịch vụ"
description: "Mọi dịch vụ RPC được daemon cung cấp — tên, phương thức, vai trò."
locale: "vi"
canonicalId: "omnitron/services-reference"
canonicalSha256: "96e25077d64ae1e5"
---

# Tham chiếu dịch vụ {#services-reference}

Tra cứu id dịch vụ và số lượng phương thức công khai cho [mã nguồn được lập chỉ mục](../reference/api-index.mdx) bên dưới. Vai trò, các giới hạn tầng truyền tải và các mô-đun được bật sẽ quyết định những lời gọi nào mà một client có thể thực hiện. Quản trị viên cục bộ và một peer đã đăng ký sử dụng các dịch vụ khác nhau để xem xét quá trình chuyển giao luồng. [Xác thực daemon](./daemon.md#auth-flow)

Kiểm tra lại trang này từ thư mục gốc của kho lưu trữ website, thay thế đường dẫn mẫu
bằng bản checkout mã nguồn Omni mà bạn đã lấy riêng:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Quá trình kiểm tra sẽ đọc từng lớp dịch vụ và các phương thức `@Public` của riêng lớp đó từ daemon cũng như dịch vụ kiểm tra sức khỏe Titan được import, sau đó đối chiếu với bảng. Xem
[hướng dẫn checkout mã nguồn](../community/contributing.md#work-on-the-documentation).

## Chỉ mục nhanh {#quick-index}

| Tệp | ID dịch vụ (Netron) | Số phương thức | Cổng kiểm soát vai trò (tiêu biểu) |
| --- | ------------------- | -------------- | ---------------------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | đọc control-plane (trạng thái); quản trị viên Unix cục bộ (địa chỉ điều khiển và xuất bản Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (quyền hiệu lực) + admin (tài khoản) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (đọc + xác nhận đã đọc của riêng mình) + operator (thay đổi trạng thái) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | hỗn hợp (5 allowAnonymous; 2 đã xác thực) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (đọc) + admin (thay đổi) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (lịch sử) + operator (triển khai/khôi phục) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (đăng ký, hủy đăng ký, thống kê) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Quyền đọc của viewer, kiểm kê & giữ vị trí của operator (`drainNode`/`resumeNode`), giải phóng ngoại tuyến của admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator xem trước đồ thị và gửi đề xuất room. Quản trị viên quản lý việc kích hoạt, phân phối và xác nhận đã đọc. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Quản trị viên chuẩn bị, mời, thu hồi, phân phối và kiểm tra xác nhận của controller tiếp nhận. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Danh tính dịch vụ đã đăng ký và chấp nhận chuyển giao để thăm dò và xác nhận peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Kiểm kê & quan sát lưu trữ của viewer, điều khiển container của operator, chấp nhận lưu trữ control-plane, các thao tác host và gateway bị hạn chế |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer cho truy vấn nhật ký và thống kê, `service_role` cho `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 56 | Kiểm kê của viewer, thao tác bundle của operator, sửa chữa của admin, diễn tập, chuyển đổi hệ thống và cập nhật cặp trình quản lý người dùng Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Mỗi thao tác kiểm tra danh tính đã đăng ký, chữ ký hoặc bằng chứng riêng cho nghi thức. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Quyền đọc và đánh giá dừng của viewer; vòng đời, đánh giá khởi chạy và kiểm tra bản phát hành của operator; quản trị viên quản lý đăng ký, đánh giá host/di trú/đặt vị trí, tải lại gateway cục bộ, di trú bản phát hành đã chuẩn bị, di trú PostgreSQL bổ sung đã đánh giá và giao thức nhận thông tin xác thực máy |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Kiểm kê của viewer, xem trước kiểm thử, nhật ký, build và chứng thực của operator, cắt tỉa và ghi đè của admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Quản trị viên instance qua socket Unix cục bộ riêng tư. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Thao tác room của operator, công cụ theo phạm vi lượt và các adapter kết nối cục bộ. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Quyền đọc control-plane, sửa chữa bị hạn chế và các thao tác diễn tập chỉ dành cho máy |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (đọc); operator/admin (nạp dữ liệu) |

Việc tham gia cụm được cung cấp trên các controller, worker và daemon độc lập:

| Tệp | ID dịch vụ (Netron) | Số phương thức | Cổng kiểm soát vai trò |
| --- | ------------------- | -------------- | ---------------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | đọc đã xác thực và từ bỏ vai trò quản trị viên |

Cùng với supervisor lõi:

| Tệp | ID dịch vụ | Số phương thức | Cổng kiểm soát vai trò |
| --- | ---------- | -------------- | ---------------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | hỗn hợp — xem [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon cung cấp facade số liệu được bảo vệ theo vai trò và import dịch vụ kiểm tra sức khỏe Titan:

| Tệp | ID dịch vụ | Số phương thức | Cổng kiểm soát vai trò |
| --- | ---------- | -------------- | ---------------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Quyền đọc của viewer/control-plane (bao gồm `getStorageStatus`); `flush` của operator/control-plane; `cleanup` và `evictApp` của admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` và `ready` công khai, 5 phương thức chi tiết yêu cầu quyền đọc control-plane |

`OmnitronMetrics` yêu cầu phân quyền cho mọi phương thức. Sử dụng `omnitron doctor` để kiểm tra xem một daemon cụ thể công khai những phương thức chẩn đoán nào cho kết nối chưa xác thực. Công cụ sẽ báo cáo phạm vi công khai quan sát được dưới dạng `auth.anonymous-surface`.

## Quy ước đặt tên {#naming-convention}

Hầu hết các id dịch vụ sử dụng định dạng PascalCase `Omnitron<Subsystem>` và không có
hậu tố phiên bản. `Health@1.0.0` là ngoại lệ, và sẽ không được
đổi tên: id này là dạng có phiên bản của chính Netron, được khai báo bởi
`@omnitron-dev/titan-health` cho mọi ứng dụng import mô-đun này,
do đó không thuộc quyền thay đổi của omnitron. Hãy truy vấn dịch vụ này kèm theo đầy đủ hậu tố.

## Những gì `availableServices` liệt kê {#what-availableservices-lists}

Khi một lời gọi `query_interface` thất bại, daemon sẽ ghi nhật ký các id mà nó hiện có.
Danh sách đó là **tập cha** của trang này: các ứng dụng được quản lý cũng đăng ký
dịch vụ của riêng chúng vào cùng một registry của Netron. Một ứng dụng có thể
đăng ký `TransformWorker` song song với các dịch vụ của chính daemon.
Một tên xuất hiện trong danh sách đó không phải là bằng chứng cho thấy đó là dịch vụ của daemon, và việc nó vắng mặt
trên trang này cũng không phải là bằng chứng của sự thiếu sót.

Truy vấn các dịch vụ thông qua cơ chế interface chuẩn của Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI và webapp thực hiện chính xác điều này ở tầng bên dưới. Các client interface
được định kiểu cho các dịch vụ daemon được xuất bản từ
`@omnitron-dev/omnitron/dto/services` (bao gồm `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`,
và các interface khác); các dịch vụ IPC nội bộ riêng tư của daemon/guardian trên các Unix socket
cục bộ chuyên biệt (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) không được công khai trên bus công cộng của daemon.

## Tóm tắt theo từng dịch vụ {#per-service-summary}

Mỗi mục con liệt kê các phương thức bạn có thể gọi trực tiếp. Để xem đầy đủ kiểu tham số và kiểu trả về, hãy tham khảo `src/services/<name>.rpc-service.ts` và các kiểu trong `src/shared/dto/` mà tệp đó import.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Quy tắc cảnh báo và gửi thông báo cho các ngưỡng do operator định nghĩa (chỉ số vượt quá giá trị, ứng dụng bị crash N lần, v.v.).

| Phương thức | Tác dụng |
| ------ | ------ |
| `getRules()` | Tất cả quy tắc cảnh báo |
| `createRule(...)` | Định nghĩa một quy tắc mới |
| `updateRule({id, expectedRevision?, ...})` | Cập nhật từng phần một quy tắc (`expectedRevision` tùy chọn giúp ngăn xung đột chỉnh sửa đồng thời) |
| `deleteRule({id, expectedRevision?})` | Xóa một quy tắc (`AlertRuleTarget` với `expectedRevision` tùy chọn) |
| `getEvents({ruleId?, status?, limit?})` | Các sự kiện cảnh báo đã được kích hoạt |
| `acknowledgeAlert({alertId})` | Đánh dấu là đã xác nhận (người xác nhận được suy ra từ phiên đã xác thực) |
| `getActiveAlerts({limit?, inboxFor?})` | Các cảnh báo đang kích hoạt, chưa được giải quyết (truyền `inboxFor` để ánh xạ trạng thái đã đọc theo từng người dùng) |
| `markNotificationsRead({inboxFor, ids})` | Lưu biên nhận đã đọc trong hộp thư cảnh báo theo từng người dùng (`viewer`+) |
| `getSummary()` | Số lượng tổng hợp (đang mở / đã xác nhận / đã giải quyết) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Xác thực người dùng, quản lý phiên và cấp phát JWT.

| Phương thức | Tác dụng |
| ------ | ------ |
| `signIn(credentials)` | Bắt đầu một phiên; trả về JWT + mã phiên |
| `validateToken({token})` | Xác minh một JWT; trả về các claims |
| `validateSession({sessionId})` | Xác minh một mã phiên |
| `refreshSession({sessionId})` | Gia hạn thời gian hết hạn của phiên |
| `signOut({sessionId})` | Hủy phiên |
| `getActiveSessions()` | Liệt kê các phiên đang hoạt động của chính caller |
| `changePassword({oldPassword, newPassword})` | Tự đổi mật khẩu |

`signIn`, `validateToken`, `validateSession`, `refreshSession` và
`signOut` đều là `allowAnonymous` (mã phiên / token chính là
thông tin xác thực). `getActiveSessions` và `changePassword` là
`@Public({ auth: true })` — bất kỳ caller nào đã xác thực đều có thể gọi để thao tác trên
danh tính của chính mình (không yêu cầu quyền quản trị viên).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Sao lưu, khôi phục và lập lịch cho cơ sở dữ liệu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Sao lưu một lần cho một cơ sở dữ liệu |
| `createArtifactBackup({project, stack, kind, bucket?})` | Chụp bản sao `storage-objects` (chỉ định rõ bucket) hoặc `tor-keys` của một stack |
| `createAllBackups(...)` | Sao lưu mọi cơ sở dữ liệu đã đăng ký |
| `createFullBackup(...)` | Sao lưu toàn bộ bao gồm cả trạng thái ngoài cơ sở dữ liệu |
| `listBackups({database?})` | Liệt kê các bản sao lưu hiện có |
| `restoreBackup({backupId, operationId?})` | Khôi phục từ một bản sao lưu |
| `deleteBackup({backupId})` | Xóa một tệp sao lưu |
| `setSchedule({database, cron})` | Cấu hình lịch sao lưu định kỳ |
| `getSchedule({database})` | Đọc lịch hiện tại |
| `listSchedules()` | Mọi lịch đã cấu hình |
| `getBackupStatus()` | Ngân sách truyền tải cơ sở dữ liệu hiệu lực, kết quả lịch, các lần chạy tiếp theo và phạm vi bao phủ của stack |
| `removeSchedule({database})` | Xóa một lịch |
| `listOperations()` | Các biên nhận sao lưu và khôi phục đang chờ xử lý, bao gồm cả các bản sao lưu không xác định đã được xem xét |
| `getOperation({id})` | Đọc một biên nhận thao tác được lưu giữ, hoặc `null` khi không tồn tại |
| `cancelOperation({id, revision})` | Yêu cầu hủy đúng phiên bản thao tác đã được xem xét |
| `reconcileOperation({id, revision})` | Kiểm tra bằng chứng thực thi được lưu giữ sau khi backend mất quyền sở hữu; không bao giờ phát lại hiệu ứng |
| `acknowledgeUnknownBackup({id, revision, reason})` | Ghi nhận quyết định của quản trị viên cho phép tạo bản sao lưu mới trong khi vẫn giữ nguyên kết quả không xác định và hạn chế khôi phục; khả dụng từ 0.4.13 |

Được điều khiển bởi các lệnh `omnitron backup`. Các thao tác đọc (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) yêu cầu quyền
`viewer`; mọi thao tác thay đổi dữ liệu đều yêu cầu quyền `admin`.

Một mã thao tác xác định một lần thử;
việc tái sử dụng mã này sẽ không thực thi lại quá trình sao lưu hoặc khôi phục. Hãy đọc biên nhận mới nhất
trước khi hủy hoặc đối soát: nếu phiên bản (revision) đã thay đổi, yêu cầu sẽ bị từ chối. Thao tác hủy
có thể trả về `cancelling` hoặc `unknown` trong khi việc hoàn tất chưa được xác nhận, và không
hoàn tác các ghi nhận vào cơ sở dữ liệu đã được áp dụng bởi quá trình khôi phục. Quá trình đối soát quan sát
tài nguyên thực thi đã ghi nhận; nó không thể suy đoán thành công từ một tiến trình bị thiếu hoặc
phát lại một thao tác chưa được xác nhận. Việc xem xét của quản trị viên sẽ ghi lại tác nhân đã xác thực
và chính xác phiên bản (revision); nó không chứng thực tệp lưu trữ hay dừng trình thực thi. Xem
[xem xét bản sao lưu không xác định](./cli.md#backup-unknown-review) để biết quy trình chấp nhận trực tuyến/ngoại tuyến
và yêu cầu về runtime tương thích.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Quyền truy cập tương thích tới các bản ghi thao tác theo từng ứng dụng cũ.

| Phương thức | Tác dụng |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Từ chối: hãy sử dụng quy trình triển khai release/stack |
| `rollback({app, deployedBy?})` | Từ chối trước khi thực hiện bất kỳ thay đổi nào; hãy chọn release trước đó thông qua quy trình stack |
| `getHistory({app?, limit?})` | Các bản ghi thao tác cũ được lưu giữ; các nhãn không phải là bằng chứng về artifact |
| `listDeployableApps()` | Danh sách rỗng: không có trình thực thi artifact theo từng ứng dụng nào được cài đặt |

Các nhãn chiến lược lịch sử được lưu giữ như những yêu cầu đã ghi nhận, không phải bằng chứng về một đợt phát hành đã được triển khai.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Khám phá các mục tiêu do Omnitron quản lý qua Docker và SSH.

| Phương thức | Tác dụng |
| ------ | ------ |
| `discoverContainers()` | Quét Docker cục bộ |
| `discoverNodes({hosts})` | Quét qua SSH các host được chỉ định |
| `scanAll()` | Quét kết hợp |

Được sử dụng bởi `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus sự kiện liên tiến trình qua Netron. Ứng dụng web đăng ký tại đây để
nhận các bản cập nhật giao diện trực tiếp.

| Phương thức | Tác dụng |
| ------ | ------ |
| `subscribe({channels, ...})` | Đăng ký một subscriber; trả về `subscriberId` |
| `unsubscribe()` | Hủy đăng ký thuộc quyền sở hữu của kết nối đang gọi |
| `getStats()` | Số lượng subscriber |

Cả ba phương thức đều cho phép viewer gọi. Việc phát sự kiện diễn ra nội bộ bên trong daemon.

Các hằng số kênh có định kiểu và payload sự kiện được export từ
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
| `getSummary()` | Tình trạng / số lượng tổng hợp |
| `registerNode(registration)` | Thêm một nút vào fleet |
| `removeNode({nodeId})` | Xóa nút |
| `setRole({nodeId, role})` | Nâng cấp / hạ cấp vai trò của một nút |
| `drainNode({nodeId})` | Đặt lệnh tạm giữ điều phối endpoint (`{ success, drainRevision }`); các tiến trình đang chạy vẫn tiếp tục hoạt động |
| `resumeNode({nodeId, drainRevision})` | Xóa lệnh tạm giữ điều phối khi nút có heartbeat mới (`<= 30s`) và `drainRevision` khớp (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Xóa lệnh tạm giữ điều phối trên một nút ngoại tuyến và đánh dấu nút đó là ngoại tuyến (`admin`) |

Các thao tác đọc (`listNodes`, `getNode`, `getSummary`) yêu cầu quyền `viewer`;
cập nhật danh mục và tạm giữ điều phối (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
yêu cầu quyền `operator`; `releaseOfflineNode` yêu cầu quyền `admin`. Bộ lập lịch ghi nhận trạng thái hoạt động cục bộ đối chiếu với bản đăng ký của chính nó.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Kiểm tra tình trạng chủ động — chạy các phép kiểm tra HTTP / TCP / DB theo yêu cầu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `checkApp({appName, port?})` | Kiểm tra một ứng dụng |
| `checkApps()` | Kiểm tra mọi ứng dụng |
| `checkInfrastructure()` | Kiểm tra Postgres / Redis / v.v. |
| `checkAll()` | Báo cáo tình trạng toàn nền tảng |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Danh mục hạ tầng đã cấp phát, điều khiển container và ingress do host sở hữu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `getState()` | Trạng thái hạ tầng đầy đủ (container, biến môi trường, mạng) |
| `listContainers({owner?}?)` | Tất cả container được quản lý (tùy chọn lọc theo `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Host / cổng / thông tin xác thực đã phân giải cho một dịch vụ logic |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Xem phần cuối nhật ký của một container |
| `startContainer({container, expectedContainerId?})` | Khởi động một container được quản lý (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Dừng một container được quản lý (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Xóa một container được quản lý (`ManagedContainerTarget`) |
| `reviewStack` | Kiểm tra hạ tầng stack hiện có để bảo toàn mà không đối soát lại |
| `provisionStack` / `inspectHostServices` | Đối soát hoặc kiểm tra hạ tầng trên host đang thực thi |
| `observeHostStartup` | Thăm dò các unit host được chọn mà không đọc dòng lệnh, nhật ký hoặc thông tin xác thực |
| `selectGatewayModule` | Xác minh và chọn mô-đun Lua đã xem xét trên một gateway được giữ lại dưới điểm dừng của bên nhận |
| `configureHostIngress` / `getHostIngress` | Cấu hình quyền sở hữu ingress hoặc đọc trạng thái đã cấu hình/đã quan sát |
| `checkHostIngress` / `validateHostIngress` | Kiểm tra thay đổi được đề xuất và xác thực đầu vào xuất bản |
| `applyHostIngress` / `removeHostIngress` | Xuất bản hoặc gỡ bỏ ingress của một chủ sở hữu với các kiểm tra thế hệ (generation) |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Khôi phục chủ sở hữu hoặc hoàn tác một lần tiếp quản bằng thế hệ (generation) kỳ vọng |
| `recoverHostIngress` | Khôi phục một lần xuất bản ingress bị gián đoạn |
| `observeStorage` / `storageActivity` | Đọc biên độ lưu trữ cục bộ, giới hạn gắn kết (`readyDecline?`) và các đặt trước lô lưu trữ đang hoạt động/tạm dừng (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Kiểm tra, đặt trước, gửi và tất toán các phiếu lô lưu trữ bộ điều khiển có giới hạn (`CONTROL_PLANE_ROLES`); hỗ trợ `observedSettlement: true`, liên kết `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), gọi `settleStorage({ ticket, outcome, snapshot?, recovery? })` mới ngay sau khi ghi, và rút không cần nhận trước thông qua `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` |

Viewer có thể đọc danh mục và nhật ký. Khởi động, dừng và xóa container
yêu cầu quyền operator hoặc quản trị viên. Thông tin kết nối, cấp phát, kiểm tra
host và chọn gateway cho phép operator, quản trị viên và các máy đã xác thực.
Cấu hình ingress, hoàn tác tiếp quản và khôi phục yêu cầu `admin`
hoặc `service_role`. Một thông tin xác thực dịch vụ chỉ cấp quyền cho các phương thức cho phép nó.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Tích hợp Kubernetes.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Liệt kê các pod |
| `getPod({name, namespace?})` | Lấy thông tin một pod |
| `deletePod({name, namespace?})` | Xóa pod |
| `getPodLogs({name, namespace?, tail?})` | Đọc phần cuối log |
| `listDeployments({namespace?})` | Liệt kê các deployment |
| `scaleDeployment({name, replicas, namespace?})` | Thay đổi số lượng bản sao |
| `restartDeployment({name, namespace?})` | Khởi động lại cuốn chiếu (rolling restart) |
| `listServices({namespace?})` | Liệt kê các service |
| `execInPod({pod, command, namespace?})` | Chạy lệnh trong pod |

Được điều khiển bởi `omnitron k8s ...`. Mọi phương thức đều yêu cầu quyền `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Truy vấn và truyền luồng (streaming) log.

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc log |
| `getLogStats()` | Thống kê dung lượng và xoay vòng log theo từng ứng dụng |
| `getIngestionStats()` | Tổng số log đã thu nạp / bị loại bỏ và độ sâu bộ đệm |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | `tail` bản ghi gần nhất, theo thứ tự cũ nhất trước (mặc định 100) |
| `readLocalLaunchLogs({handles, ...})` | Phân trang các hàng trong cơ sở dữ liệu `logs` cục bộ trên máy nhận (`nodeId IS NULL`) cho các handle đã xác nhận và khung thời gian khởi chạy (`service_role`) |

`omnitron logs` gọi `queryLogs` hoặc `streamLogs`. Lưu ý rằng bộ lọc toàn văn là `search`, không phải `grep`, và `streamLogs` hoạt động theo cơ chế thăm dò (poll) — nó trả về một trang dữ liệu kết thúc tại thời điểm hiện tại chứ không giữ một kết nối đăng ký (subscription) mở liên tục.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Sử dụng `OmnitronNodes` để kiểm tra một máy đã đăng ký, xem lịch sử tình trạng (health history) hoặc quản lý phần mềm của máy đó. Xem [Phân phối và khôi phục hệ thống Linux](./cluster.md#linux-system-delivery) để biết thứ tự các thao tác.

| Nhóm phương thức | Các phương thức |
| --------------- | ------- |
| Danh mục tài nguyên | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kiểm tra | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Lịch sử | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Khác | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon từ xa | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh và đo lường từ xa | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Sửa chữa dữ liệu lịch sử (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Thao tác với gói (bundle) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Diễn tập gửi cảnh báo](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Khôi phục giai đoạn thụ động (passive stage) | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Phân phối và kích hoạt hệ thống | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Cập nhật cặp trình quản lý người dùng (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Nâng cấp | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Triển khai backend được quản lý | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (công khai `preflightSelectionRevision` trên `KernelRolloutTarget`) |

Bao gồm cơ chế thanh thời gian hoạt động (uptime-bar) mà ứng dụng web sử dụng để vẽ các thanh trạng thái sẵn sàng màu xanh lá/vàng/đỏ.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Tự động hóa Xec và shell, được dùng chung bởi Console, CLI và MCP cục bộ. Từ Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` cùng các run ID ổn định do bên gọi tạo ra dùng chung một hợp đồng thực thi bền vững (durable execution contract). Mọi phương thức đều yêu cầu quyền `admin`; phiên làm việc của người dùng được xác thực lại tại ranh giới dịch vụ. Các thao tác ghi (mutation) phải ghi lại ý định kiểm toán (audit intent) trước khi có hiệu lực.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createPipeline(definition)` | Định nghĩa một pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Thay thế có điều kiện định nghĩa đã được xem xét, giữ nguyên ID và lịch sử chạy của nó |
| `getPipeline({id, workspace?})` | Đọc một pipeline, phiên bản (revision) và khả năng cập nhật có điều kiện của nó |
| `listPipelines(query?)` | Liệt kê các định nghĩa đã đăng ký (tùy chọn truy vấn phân trang/lọc) |
| `listWorkspace({project, stack?, limit?})` | Trả về các định nghĩa và tóm tắt lịch sử chạy cho workspace đã chọn. Các định nghĩa sử dụng đích (target) hiện tại của chúng và các lần chạy sử dụng đích đã được ghi nhận tại thời điểm tiếp nhận (admission). |
| `deletePipeline({id})` | Xóa một pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Lưu bền vững một yêu cầu ổn định mà không thực thi nó |
| `startRun({runId, expectedDigest, params?})` | Nhận xử lý yêu cầu đã được xem xét đúng một lần, hoặc khôi phục biên nhận (receipt) hiện có của nó |
| `resumeRun({runId, expectedDigest, params?})` | Tiếp tục từ điểm kiểm tra (checkpoint) đã được xem xét, giữ nguyên phần công việc đã hoàn thành và chặn các tác động không chắc chắn |
| `reconcileRun({runId})` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối (dispatch), giữ nguyên trạng thái hội tụ của đích hoặc kết quả không xác định |
| `executePipeline({runId, id, expectedRevision, params?})` | Chuẩn bị và khởi chạy thông qua cùng một hợp đồng run-ID ổn định |
| `cancelRun({runId})` | Yêu cầu hủy bỏ và chờ quá trình thực thi thuộc quyền sở hữu kết thúc |
| `getRunStatus({runId})` | Một lần chạy kèm đầu ra theo từng bước có giới hạn và thông tin chẩn đoán |
| `listRuns({pipelineId?, limit?})` | Tóm tắt lịch sử có giới hạn; không bao gồm đầu ra của bước và các tham số |
| `inspectPhysicalRestore({project, stack, ...})` | Kiểm tra buổi diễn tập khôi phục vật lý PostgreSQL và các bằng chứng đã được ghi nhận |

Xem [Tự động hóa Xec](./automation.md) để biết các giới hạn thực thi, xem xét phiên bản (revision review), hủy bỏ và khôi phục lỗi. Một bước `kind: "release"` mang theo một `PipelineReleaseTarget`: project, stack, app đã đăng ký, danh tính artifact tạo ra (producer artifact identity) và điểm vào đã biên dịch tương đối với gói (package-relative compiled entry). Chủ sở hữu thường trú đã xác minh (verified resident owner) sẽ cung cấp tệp thực thi. Các bản ghi `PipelineReleaseExecution` theo từng lần thử giữ cho bằng chứng cài đặt và chủ sở hữu quan sát được tách biệt với định nghĩa đã lưu. Xem [các bước phát hành được ghim](./automation.md#execute-a-pinned-release). Một tiến trình con không phải là sandbox cho mã nguồn tác nhân (agent code) không đáng tin cậy.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` chỉ dành cho `admin`: phương thức này thu thập các khai báo bootstrap trong những tiến trình con có giới hạn và lưu lại snapshot thành công gần nhất.
Phương thức trả về `refreshed` cùng danh sách `failures` theo từng ứng dụng, đồng thời giữ nguyên metadata trước đó nếu xảy ra lỗi. Các thao tác `viewer` là `getTopology` và `getTopologyWorkspace` báo cáo nguồn khai báo, thời điểm thu thập và các cảnh báo mức độ bao phủ mà không cần import mã bootstrap. Xem [mức độ bao phủ khai báo](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` là một thao tác `viewer` tường minh. Phương thức này so sánh hash và số byte của archive được lưu giữ với danh mục phát hành, báo cáo các entry point đã cài đặt bị sửa đổi cùng metadata bản dựng của framework, và không bao giờ tạo biên nhận khởi chạy. Phương thức tương ứng phía node là `OmnitronDaemon.inspectInstalledArtifacts({ names })`, chấp nhận các khóa kiểm kê chủ sở hữu chuẩn và cho phép cả người dùng đọc lẫn các danh tính dịch vụ cluster đã xác thực. Cả hai đều chỉ đọc, có giới hạn tài nguyên và tách biệt khỏi cơ chế polling trạng thái. Xem [bằng chứng phát hành](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` là một thao tác `viewer`. Phương thức trả về các kiểm tra điều kiện tiên quyết có dấu thời gian, các thay đổi dự kiến và phạm vi chưa được xác minh một cách tường minh mà không cần cấp phát hạ tầng hay import bootstrap ứng dụng. Tên cấu hình đã import phân giải về cùng phạm vi runtime như Start; báo cáo vẫn giữ nguyên tên dự án và stack công khai. Các tiến trình đọc đồng thời sẽ dùng chung một phiên kiểm tra đang diễn ra. Xem [mức độ sẵn sàng trước khi khởi chạy](./console.md#stacks).

Bộ đăng ký dự án và stack cung cấp các kiểm tra phát hành, thao tác tài khoản, quyền sở hữu hạ tầng và biên nhận vòng đời theo từng node.

| Nhóm phương thức | Phương thức |
| ---------------- | ----------- |
| Dự án | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Ứng dụng và topology dự án | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace đích | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Danh mục stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Vòng đời | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Quyền sở hữu hạ tầng | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Cấu hình host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Tài khoản stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Dừng và tiếp tục trên node nhận | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Định tuyến và bàn giao trên node nhận | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Phân bổ vị trí | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Chuẩn bị bản phát hành | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Di trú và khôi phục | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Triển khai | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` và `migrateRelease` (chỉ dành cho `admin`) rà soát và chạy các bản di trú phát hành cục bộ đã chuẩn bị trên các binding PostgreSQL được lưu giữ với sổ cái theo từng chương trình (bị từ chối bởi `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (chỉ dành cho `admin`) gắn các bộ đếm lần thử dùng một lần trên controller cho việc điều phối phát hành có thể tiếp tục lại; `checkRelease`/`deployReviewedRelease` chấp nhận `applicationChange` (`{ add }` hoặc `{ returnOf }`) dưới chế độ `infrastructure: 'preserve'`; và `stackMaintenance` hỗ trợ thêm các thao tác bảo trì cặp người dùng đã được rà soát `'review' | 'hold' | 'verify' | 'release'` với `userHold` (trả về `UserMaintenanceReceipt` và `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` chỉ dành cho `admin`. Khi không truyền `review`, phương thức xem trước thao tác tải lại gateway từ cây làm việc cục bộ cho một thay đổi `lua/*.lua` duy nhất giữa hai commit Git 40 ký tự phân biệt trên checkout đã mount và container được giữ lại (`operation: 'reload'` hoặc `'adopt'`). Việc truyền `retainedStop` (UUID v4 chữ thường của thao tác dừng `--keep-infrastructure` đã hoàn tất hiện tại trên một stack cục bộ đang tắt) sẽ rà soát gateway của checkout ở trạng thái nguội mà không khởi chạy ứng dụng (`savedStart: null`, `launch: 'separate-review-required'`). Việc truyền digest `review` SHA-256 64 ký tự được trả về sẽ áp dụng chính xác chuyển đổi đó và ghi nhật ký kiểm toán `project.infrastructure.reload-gateway` (bao gồm cả `retainedStop` khi có mặt) mà không ghi lại đường dẫn cục bộ, nội dung tệp hay các quan sát từ worker.

`reviewGatewayPreparation` và `retryPublishedApplications` (cả hai đều chỉ dành cho `admin`) điều phối việc khôi phục có rà soát sau khi một lần tải lên gateway trực tiếp bị từ chối.
`reviewGatewayPreparation` xác minh cả hai cây ứng dụng đã cài đặt, bộ chọn trực tiếp, thế hệ đang phục vụ và bằng chứng từ chối dưới một lease của host, rồi trả về `{ gatewayReview }`. Việc truyền `gatewayReview` vào `retryPublishedApplications` thực hiện một lần thử lại chỉ dành cho tệp tĩnh mà không cài đặt lại ứng dụng, không thay đổi bộ chọn hay tải lại gateway.

`updateProject({ name, path })` thay đổi vị trí đã đăng ký trong khi vẫn giữ nguyên tên dự án, lịch sử đăng ký, thiết lập stack được bật và namespace workspace. Tên thư mục gốc (directory basename) không phải là yêu cầu đổi tên. Hãy dừng các stack đang chạy hoặc đang khởi chạy trước khi chuyển dự án sang một thư mục phát hành khác. Cấu hình được tải lại từ đường dẫn mới trong lần khởi chạy tiếp theo. Đường dẫn bị từ chối sẽ giữ nguyên thông tin đăng ký không đổi. Hãy dùng một thư mục phát hành bất biến cho các bản cập nhật; nếu dùng symlink `current` có thể thay đổi, định nghĩa tiến trình và danh tính gói đã cài đặt có thể bị lệch nhau.

Phân quyền: tất cả các thao tác đọc (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) yêu cầu quyền `viewer`; `startStack`, `stopStack` và `resumeInstalledStack` yêu cầu `operator`; các thao tác CRUD dự án (`addProject`, `updateProject`, `removeProject`) và CRUD stack (`createStack`, `deleteStack`) yêu cầu `admin`. Các thao tác thay đổi trạng thái đích (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) cũng yêu cầu `admin`. Chúng lưu giữ ý định đích chứ không phải cấu hình triển khai thực thi được. Xem [hợp đồng workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` và `stopStack({ project, stack, review?, keepInfrastructure? })` dùng chung một chế độ boolean nghiêm ngặt. Nếu bỏ trống hoặc là `false`, các container của stack sẽ bị xóa sau khi ứng dụng dừng; nếu là `true`, chúng cùng quyền sở hữu tương ứng sẽ được giữ lại. Chuỗi, số và `null` đều không hợp lệ. Chế độ này là một phần của digest rà soát, kế hoạch trên node và giấy phép cluster đã ký; việc thay đổi nó sẽ làm mất hiệu lực bản rà soát. Biên nhận giữ lại đã được xác nhận sẽ ghi nhận `keepInfrastructure: true`, `keptContainers` và một danh sách `removedContainers` rỗng. Trường công khai `stopOperation.keepInfrastructure` giữ nguyên chế độ đã chọn xuyên suốt các lần tải lại trang và backend. Việc giữ lại vẫn bảo toàn lựa chọn bản phát hành nhưng tắt khả năng tự động khởi chạy ứng dụng, giống như một lần dừng hoàn toàn. Nó không bổ sung đường dẫn thực thi chỉ dành cho quản trị viên hay cấp quyền thay đổi cho `viewer`.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Thao tác CRUD secret đã mã hóa.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `get({key})` | Giải mã và đọc một secret |
| `set({key, value})` | Mã hóa và lưu trữ |
| `delete({key})` | Xóa |
| `list()` | Liệt kê các khóa (ẩn giá trị) |
| `generate({key, bytes?, encoding?})` | Tạo và lưu trữ một secret ngẫu nhiên mà không trả về bản rõ (plaintext) |
| `copy({from, to})` | Sao chép một secret giữa các khóa vault mà không làm lộ bản rõ |

Luôn yêu cầu vai trò `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Đồng bộ hóa trạng thái liên daemon (giao tiếp service-to-service, được sử dụng ở chế độ cluster).

| Phương thức | Tác dụng |
| ----------- | -------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Lấy dữ liệu đồng bộ đang chờ xử lý |
| `issueAlertDrill()` | Đưa một sự cố kiểm thử được đánh dấu vào hàng đợi trên worker cho controller đã xác thực |
| `inspectAlertDrill(ticket)` | Đọc bằng chứng từ worker cho ticket gốc. Cả hai phương thức diễn tập đều yêu cầu `service_role`. |
| `ackDrained({ids, receipt?})` | Xác nhận những dữ liệu mà bên gọi đã tiếp nhận bền vững |
| `getSyncStatus()` | Trạng thái đồng bộ hiện tại |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Đọc một trang giới hạn các metric lịch sử được lưu giữ; dành cho `admin` hoặc danh tính dịch vụ |
| `acknowledgeReconciliation({proofs})` | Đối soát bằng chứng được lưu giữ với các bằng chứng cơ sở dữ liệu gắn theo payload (chỉ dành cho danh tính dịch vụ) |

`drainBuffer` và `readUnverifiedMetrics` chấp nhận quản trị viên và các máy đã xác thực. Chỉ `service_role` mới có thể xác nhận một lô đã rút (drained batch) hoặc đối soát bằng chứng lịch sử. Quản trị viên kiểm tra và sửa chữa bản ghi thông qua `OmnitronNodes.reconcileNodeMetrics` trên controller. Kiểm tra là chế độ mặc định. Truyền `restore: true` để sửa chữa. Controller gắn kết từng lô với kết nối node đã xác thực của nó. Tất cả các vai trò đọc trên Console và máy đã xác thực đều có thể gọi `getSyncStatus`.

Cơ chế sao chép dữ liệu trên production sử dụng kết nối mesh đã xác thực của master để lấy các lô `drainBuffer` từ mỗi slave. Master nạp một lô trước khi gọi `ackDrained`; các mục đang chờ vẫn sẵn sàng để thử lại cho đến khi được xác nhận. Các mục bị từ chối vẫn ở trạng thái chờ. Các mục bị loại bỏ vĩnh viễn được ghi log ở mức lỗi và được xác nhận tường minh.

Hãy kiểm tra các mục đang chờ, lần xác nhận gần nhất, khả năng kết nối tới node và log mesh khi chẩn đoán quá trình sao chép. Một chỉ số không đọc được đồng nghĩa với trạng thái không xác định, chứ không phải hàng đợi rỗng.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Danh mục thông tin host.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `getSnapshot({ fresh?, section? }?)` | Thông tin CPU, bộ nhớ, mount, giao diện mạng ngoài, container và daemon đang chạy trên host. Một lần đọc mới sẽ chờ một lượt thu thập dùng chung khi snapshot trong cache đã cũ; truyền `{ fresh: true, section: 'disks' }` để lấy một `DiskSnapshot` gọn nhẹ. |

Ứng dụng web sử dụng phương thức này cho thẻ thông tin host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Phương thức | Vai trò | Tác dụng |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Thống kê relay cho các trình đọc được ủy quyền và các nút ngang hàng máy trên master |
| `previewReset({ scope })` | `admin` | Xem trước kích thước các bảng bị ảnh hưởng (`TelemetryResetPreview`) và cấp một UUID duyệt dùng một lần có hiệu lực trong 2 phút |
| `resetHistory({ scope, review })` | `admin` | Xác minh bản duyệt đã gắn kết, cắt ngắn (truncate) các bảng đã chọn và commit biên nhận kiểm toán `telemetry.reset` trong một giao dịch duy nhất (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Tra cứu `TelemetryResetResult` đã commit (hoặc `null`) sau khi bị mất phản hồi xác nhận |

Các worker sử dụng giao thức `OmnitronSync` đã xác thực để sao chép log và
metric; một controller sẽ xác nhận dữ liệu đã commit (xem
[bằng chứng sao chép](./cluster.md)).

Các thao tác đặt lại yêu cầu một PostgreSQL controller có bật lưu trữ kiểm toán
(các worker/slave và daemon chỉ dùng SQLite sẽ từ chối chúng). Mỗi bản duyệt được gắn với
`userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) của người gọi và
danh tính cơ sở dữ liệu/bảng (`oid` và `pg_relation_filenode`), hết hạn sau 120
giây và được tiêu thụ trước khi quá trình thực thi cơ sở dữ liệu bắt đầu.

Các DTO dùng chung và runtime type guard được xuất từ
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` và `isTelemetryResetResult`.
Xem [`omnitron telemetry reset`](./cli.md#telemetry-reset) và
[Đặt lại lịch sử telemetry](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Các controller, worker và daemon độc lập báo cáo trạng thái tham gia của chúng. Một controller đã đăng ký còn báo cáo thêm lease PostgreSQL của nó.

| Phương thức | Tác dụng |
| --- | --- |
| `getClusterState()` | Thẩm quyền, lý do, epoch bền vững, độ mới của lease, leader quan sát được và số lượng nút ngang hàng |
| `stepDown()` | Hạ cấp cục bộ và giải phóng epoch của controller này |
| `isLeader()` | Nút này có đang giữ một lease mới đã được xác nhận hay không |

Tất cả các thao tác đọc đều yêu cầu quyền viewer/operator/admin hoặc một danh tính dịch vụ control-plane.
Thao tác hạ cấp yêu cầu quyền quản trị viên. Các phương thức
bỏ phiếu và heartbeat ẩn danh trước đây đã bị loại bỏ. Một quan sát lease
không phải là hàng rào bảo vệ cho các tác dụng từ xa; xem [điều phối cụm](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Thu thập và truy vấn dấu vết phân tán (distributed trace).

| Phương thức | Tác dụng |
| ------ | ------ |
| `ingestSpan(span)` | Đẩy một span đơn lẻ |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Lấy một trace |
| `queryTraces(filter)` | Lọc theo dịch vụ / thao tác / thời lượng / thẻ / khoảng thời gian |
| `getServiceMap()` | Cấu trúc liên kết lời gọi dịch vụ suy diễn được |

## Tóm tắt vai trò xác thực {#auth-role-recap}

| Vai trò     | Thành viên                         | Khả năng điển hình |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Kiểm tra chỉ đọc |
| `operator`  | `operator`, `admin`                | Vòng đời + mở rộng quy mô |
| `admin`     | chỉ `admin`                        | Thực thi tùy ý, tự động hóa, SSH, tắt máy, secret, thay đổi vai trò |
| ẩn danh     | bất kỳ ai có quyền truy cập socket | `ping` và các endpoint đăng nhập/phiên công khai |

Các phương thức trên cùng một dịch vụ có thể có vai trò khác nhau:
- `OmnitronAuth.signIn` là ẩn danh;
  `OmnitronAuth.getActiveSessions` yêu cầu bất kỳ người gọi đã xác thực nào
  (`@Public({ auth: true })`), hoạt động trên chính danh tính của người gọi
  — không giới hạn chỉ admin.
- `OmnitronProject.listProjects` yêu cầu `viewer`;
  `OmnitronProject.startStack` yêu cầu `operator`; `OmnitronProject.deleteStack`
  yêu cầu `admin`.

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

Đoạn mã tương tự cũng hoạt động với một daemon từ xa bằng cách đổi URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` cũng xuất các hàm
trợ giúp control-plane dùng chung bao gồm `isLostRpcAcknowledgement` (phân biệt
mất kết nối truyền tải không rõ ràng với từ chối RPC đã được xác nhận), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` và
`projectStarterOptions`.

### Khai báo bootstrap chỉ nhận request — `defineRequestOnly` {#define-request-only}

Khi một artifact bootstrap đã niêm phong phải chấp nhận request trên một độ lệch cổng được dịch chuyển
trong khi trì hoãn các tác vụ nền có tác dụng phụ cho đến khi được xác minh rõ ràng,
hãy xuất định nghĩa của nó bằng `defineRequestOnly(input, spec)` từ
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Nó
lọc bỏ các module chỉ chạy nền không có cổng lắng nghe hoặc cấu trúc liên kết lộ ra ngoài,
áp dụng `spec.portOffset`, và niêm phong các lifecycle hook để các trình đọc metadata và
chủ sở hữu tiến trình thông thường không thể vô tình khởi chạy các worker đang bị trì hoãn.

## Các mẫu cần tránh {#anti-patterns}

- **Gọi các phương thức làm thay đổi trạng thái qua mặt phẳng TCP công khai mà không có
  RBAC.** Các phương thức cấp operator làm thay đổi trạng thái ứng dụng — chỉ mở ra
  đằng sau cơ chế xác thực phù hợp.
- **Thực hiện các lời gọi chạy dài trên RPC.** Một số phương thức (triển khai, khôi phục
  bản sao lưu) có thể chạy hàng phút — hãy ưu tiên mẫu fire-and-forget
  (bắt đầu chạy; thăm dò trạng thái) thay vì giữ kết nối RPC lâu.
- **Gửi telemetry chưa xác thực tới daemon.** Các worker được quản lý giữ lại các mục sao chép trong outbox của chúng. Hãy theo dõi việc phân phối thông qua nút đã đăng ký và các biên nhận lưu trữ bền vững của nó.
- **Coi `OmnitronSync` như một API công khai.** Đây là cơ chế nội bộ giữa daemon với
  daemon. Cấu trúc có thể thay đổi giữa các bản phát hành mà không
  báo trước.

## Dịch vụ phát hành và kiểm toán {#release-and-audit-services}

`OmnitronRelease` cung cấp `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` và
`deployments`. Các operator có thể dùng `previewTests` để kiểm tra lựa chọn kiểm thử tại
bản sửa đổi dự án được yêu cầu trước khi bắt đầu build. `prune` (chỉ admin) chấp nhận phạm vi
`project` tùy chọn, bảo vệ các lựa chọn stack đang hoạt động (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, và bằng chứng worker hoặc
consumer) cùng với lịch sử kiểm toán, từ chối `apply: true` kiểu cũ, và yêu cầu
chuỗi digest hex 64 ký tự `review` được trả về từ bản xem trước của nó trước khi xóa các artifact.
Trong kho lưu trữ phát hành riêng tư mặc định của controller (khi `OMNITRON_RELEASES_DIR` chưa
được đặt và không có bản build nào đang hoạt động hoặc trong hàng đợi), các bản triển khai ứng dụng đã xác nhận cũng
tự động loại bỏ các tệp lưu trữ ứng dụng lỗi thời không còn được tham chiếu trong khi vẫn bảo toàn
các mục tiêu khôi phục, đường dẫn gateway `statics/`, danh tính manifest và log chuẩn bị
(ghi nhận các mục kiểm toán `release.retention.archived` hoặc `release.retention.deferred`).
Quá trình thực thi build và trạng thái artifact tách biệt với lịch sử
triển khai. Xem [Phát hành và xác minh](./releases.md) để biết quy trình làm việc.

`OmnitronAudit` cung cấp `available` và `list`, cả hai đều giới hạn cho quản trị viên.
Hãy kiểm tra tính khả dụng trước khi diễn giải một kết quả rỗng như là bằng chứng cho thấy không có
thao tác nào diễn ra. Nhật ký kiểm toán ghi lại ai đã yêu cầu các thay đổi trên control-plane
và kết quả của chúng.

## Quản trị Console và SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Xem [Quyền truy cập Console](./access.md) để biết về giao dịch, kiểm toán và thu hồi quyền.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Xem [Không gian làm việc SSH](./terminal.md) để biết về quyền sở hữu, xác minh máy chủ và I/O nhị phân có giới hạn. Cả hai dịch vụ đều được đăng ký trên một master; chúng không phải là các API quản lý người dùng ứng dụng.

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

| Tệp | ID dịch vụ | Phương thức | Cổng vai trò |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | danh tính dịch vụ mesh đã xác thực |

`OmnitronFiles` là API quản trị viên chỉ có trên master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Mỗi lời gọi đều xác thực lại thẩm quyền con người; các thao tác thay đổi dữ liệu và đọc nội dung đều yêu cầu mục đích kiểm toán.

`OmnitronFileNode.invoke` chạy trên mỗi nút và chỉ chấp nhận giao thức tệp định kiểu v1 cho các nút ngang hàng dịch vụ control-plane đã xác thực. Nó triển khai quyền truy cập hệ điều hành, staging riêng tư và biên nhận ghi bền vững. Nó không phải là proxy RPC cho trình duyệt hay ứng dụng. Xem [Không gian làm việc tệp](./files.md).


Các thao tác dừng, tiếp tục, định tuyến và bàn giao phía bên nhận trong `OmnitronProject` chỉ chấp nhận thông tin xác thực máy đã được xác thực.
`stopStack` và `resumeInstalledStack` điều phối chúng thay mặt cho một operator.
Các nút xác minh quyền sở hữu và điều kiện tiếp nhận trước khi áp dụng tác dụng. Các biên nhận bền vững
của chúng luôn khả dụng cho controller sau khi xảy ra gián đoạn truyền tải.

`OmnitronProject` cũng điều phối các bản di trú PostgreSQL bổ sung đã được duyệt
thông qua sáu phương thức (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), ủy quyền việc rào chắn trình ghi
và lưu trữ kết quả bền vững cho dịch vụ Unix-socket cục bộ độc lập
`OmnitronPreservedDataOwner` của bên nhận (`serveMigrationDataOwner`
từ `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` ngoài ra còn
cung cấp `markNotificationsRead` (và `inboxFor` trên `notifications`) cùng với
`OmnitronAlerts.markNotificationsRead` để đồng bộ hóa biên nhận đã đọc của hộp thư đến
riêng tư qua Netron (`daemon.inbox_changed`). Các thao tác thay đổi container trên
`OmnitronInfra` chấp nhận `ManagedContainerTarget` (`expectedContainerId`) để một
hành động cũ không thể tác động lên một container đã được tạo lại. Xem
[Các bản di trú PostgreSQL bổ sung đã được duyệt](./migrations.md#reviewed-additive-postgres-migrations).

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — dịch vụ `OmnitronDaemon` + mô hình xác thực
- [Kiến trúc](./architecture.md) — nơi các dịch vụ này hoạt động
- [CLI](./cli.md) — hầu hết các lệnh đều ánh xạ trực tiếp tới một phương thức tại đây
- [Console](./console.md) — ứng dụng web sử dụng cùng các dịch vụ này
