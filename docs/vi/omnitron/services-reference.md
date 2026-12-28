---
sidebar_position: 6
id: "vi/omnitron/services-reference"
slug: "/vi/docs/omnitron/services-reference"
title: "Tham chiếu dịch vụ"
description: "Mọi dịch vụ RPC được daemon cung cấp — tên, phương thức, vai trò."
locale: "vi"
canonicalId: "omnitron/services-reference"
canonicalSha256: "a162dfba300fcc2b"
---

# Tham chiếu dịch vụ {#services-reference}

Tra cứu ID dịch vụ và số lượng phương thức công khai cho [mã nguồn đã lập chỉ mục](../reference/api-index.mdx) bên dưới. Vai trò, giới hạn truyền tải và các module được bật quyết định những lời gọi mà client có thể thực hiện. Quản trị viên cục bộ và peer đã đăng ký sử dụng các dịch vụ khác nhau để rà soát một lượt chuyển luồng. [Xác thực daemon](./daemon.md#auth-flow)

Kiểm tra lại trang này từ thư mục gốc của kho lưu trữ website, thay thế đường dẫn mẫu
bằng bản checkout mã nguồn Omni bạn đã lấy riêng:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Lệnh kiểm tra đọc từng lớp dịch vụ và các phương thức `@Public` riêng của nó từ daemon cùng dịch vụ sức khỏe Titan được import, sau đó đối chiếu với bảng bên dưới. Xem
[hướng dẫn checkout mã nguồn](../community/contributing.md#work-on-the-documentation).

## Mục lục nhanh {#quick-index}

| Tệp | ID dịch vụ (Netron) | Phương thức | Cổng vai trò (điển hình) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | quyền đọc control-plane (trạng thái); quản trị viên Unix cục bộ (địa chỉ điều khiển và phát hành Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (quyền hiệu lực) + admin (tài khoản) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + phiên người dùng trực tiếp / CLI cục bộ tin cậy |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (đọc + biên nhận đã đọc của chính mình) + operator (thay đổi trạng thái) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | hỗn hợp (5 allowAnonymous; 2 cần xác thực) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (đọc) + admin (thay đổi trạng thái) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (lịch sử) + operator (triển khai/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (đăng ký, hủy đăng ký, thống kê) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Viewer đọc và operator thay đổi danh mục |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator xem trước đồ thị và gửi đề xuất phòng. Quản trị viên quản lý việc kích hoạt, bàn giao và biên nhận đã đọc. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Quản trị viên chuẩn bị, mời, thu hồi, bàn giao và kiểm tra biên nhận của controller tiếp nhận. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Danh tính dịch vụ đã đăng ký và xét duyệt chuyển giao cho kiểm tra peer và biên nhận. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Viewer xem danh mục, operator điều khiển container, các thao tác host và gateway bị giới hạn |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer cho truy vấn log và thống kê, `service_role` cho `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Viewer xem danh mục, operator thao tác bundle, admin sửa chữa, diễn tập và chuyển đổi hệ thống |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Mỗi thao tác kiểm tra danh tính đã đăng ký, chữ ký hoặc bằng chứng riêng cho nghi thức. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + phiên người dùng trực tiếp / CLI cục bộ tin cậy |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Viewer đọc và rà soát, operator khởi động/dừng, quản trị viên quản lý đăng ký, tải lại gateway cục bộ, các migration PostgreSQL bổ sung đã qua rà soát và giao thức bên nhận thông tin xác thực máy |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer xem danh mục, operator xem trước kiểm thử, log, build và chứng thực, admin dọn dẹp và ghi đè |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Quản trị viên instance qua Unix socket cục bộ riêng tư. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Thao tác phòng của operator, công cụ theo phạm vi lượt và các adapter kết nối cục bộ. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Quyền đọc control-plane, sửa chữa giới hạn và thao tác diễn tập chỉ dành cho máy |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (đọc); operator/admin (nạp dữ liệu) |

Khả năng tham gia cụm được mở trên các controller, worker và daemon độc lập:

| Tệp | ID dịch vụ (Netron) | Phương thức | Cổng vai trò |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | quyền đọc đã xác thực và nhường quyền quản trị viên |

Cùng với trình giám sát cốt lõi:

| Tệp | ID dịch vụ | Phương thức | Cổng vai trò |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | hỗn hợp — xem [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon cung cấp facade metrics được bảo vệ theo vai trò và import dịch vụ sức khỏe của Titan:

| Tệp | ID dịch vụ | Phương thức | Cổng vai trò |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/control-plane đọc (bao gồm `getStorageStatus`); operator/control-plane `flush`; admin `cleanup` và `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | công khai `live` và `ready`, 5 phương thức chi tiết yêu cầu quyền đọc control-plane |

`OmnitronMetrics` yêu cầu phân quyền cho mọi phương thức. Dùng `omnitron doctor` để kiểm tra những phương thức chẩn đoán nào mà một daemon cụ thể đang mở cho kết nối chưa xác thực. Công cụ báo cáo phạm vi lộ diện quan sát được dưới dạng `auth.anonymous-surface`.

## Quy ước đặt tên {#naming-convention}

Hầu hết các ID dịch vụ sử dụng dạng PascalCase `Omnitron<Subsystem>` không có
hậu tố phiên bản. `Health@1.0.0` là ngoại lệ, và sẽ không bị
đổi tên: ID này là dạng có phiên bản riêng của Netron, được khai báo bởi
`@omnitron-dev/titan-health` cho mọi ứng dụng import
module này, nên omnitron không có quyền thay đổi. Hãy truy vấn nó kèm theo đầy đủ
hậu tố.

## Danh sách `availableServices` chứa gì {#what-availableservices-lists}

Khi `query_interface` thất bại, daemon sẽ ghi log các ID mà nó hiện có.
Danh sách đó là một **tập cha** của trang này: các ứng dụng được quản lý cũng đăng ký
dịch vụ riêng của chúng vào cùng registry Netron. Một ứng dụng có thể
đăng ký `TransformWorker` bên cạnh các dịch vụ riêng của daemon.
Một tên xuất hiện trong danh sách đó không phải là bằng chứng về một dịch vụ daemon, và việc nó vắng mặt
khỏi trang này cũng không phải là bằng chứng về một thiếu sót.

Truy vấn các dịch vụ thông qua cơ chế interface chuẩn của Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI và ứng dụng web thực hiện chính xác điều này ở tầng dưới. Các interface client
có định kiểu được phát hành từ subpath `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); các dịch vụ khác có thể được truy vấn
không định kiểu qua `queryInterface(serviceId)`.

## Tóm tắt từng dịch vụ {#per-service-summary}

Mỗi tiểu mục liệt kê các phương thức bạn có thể gọi trực tiếp. Để xem đầy đủ
kiểu tham số và kiểu trả về, hãy tham khảo `src/services/<name>.rpc-service.ts`
và các kiểu trong `src/shared/dto/` mà nó import.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Quy tắc cảnh báo + gửi thông báo cho các ngưỡng do operator định nghĩa (metric
vượt giá trị, ứng dụng sập N lần, v.v.).

| Phương thức | Tác dụng |
| ------ | ------ |
| `getRules()` | Toàn bộ quy tắc cảnh báo |
| `createRule(...)` | Định nghĩa một quy tắc mới |
| `updateRule({id, expectedRevision?, ...})` | Cập nhật từng phần quy tắc (`expectedRevision` tùy chọn giúp chống chỉnh sửa đồng thời) |
| `deleteRule({id, expectedRevision?})` | Xóa một quy tắc (`AlertRuleTarget` với `expectedRevision` tùy chọn) |
| `getEvents({ruleId?, status?, limit?})` | Các sự kiện cảnh báo đã kích hoạt |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Đánh dấu đã xác nhận tiếp nhận |
| `getActiveAlerts({limit?, inboxFor?})` | Các cảnh báo đang kích hoạt, chưa được xử lý (truyền `inboxFor` để chiếu trạng thái đã đọc theo từng người dùng) |
| `markNotificationsRead({inboxFor, ids})` | Lưu bền biên nhận đã đọc hộp thư cảnh báo theo từng người dùng (`viewer`+) |
| `getSummary()` | Số lượng tổng hợp (đang mở / đã xác nhận / đã xử lý) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Xác thực người dùng, quản lý phiên, cấp phát JWT.

| Phương thức | Tác dụng |
| ------ | ------ |
| `signIn(credentials)` | Bắt đầu một phiên; trả về JWT + ID phiên |
| `validateToken({token})` | Xác minh JWT; trả về các claim |
| `validateSession({sessionId})` | Xác minh một ID phiên |
| `refreshSession({sessionId})` | Gia hạn thời hạn phiên |
| `signOut({sessionId})` | Hủy phiên |
| `getActiveSessions()` | Liệt kê các phiên đang hoạt động của chính người gọi |
| `changePassword({oldPassword, newPassword})` | Tự đổi mật khẩu |

`signIn`, `validateToken`, `validateSession`, `refreshSession`, và
`signOut` đều là `allowAnonymous` (ID phiên / token đóng vai trò là
thông tin xác thực). `getActiveSessions` và `changePassword` là
`@Public({ auth: true })` — bất kỳ người gọi đã xác thực nào, thao tác trên
chính danh tính của mình (không giới hạn chỉ admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Sao lưu, khôi phục và lập lịch cơ sở dữ liệu.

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
| `getSchedule({database})` | Đọc lịch biểu hiện tại |
| `listSchedules()` | Mọi lịch biểu đã cấu hình |
| `getBackupStatus()` | Ngân sách truyền tải cơ sở dữ liệu hiệu lực, kết quả lịch biểu, lần chạy tiếp theo và phạm vi bao phủ stack |
| `removeSchedule({database})` | Xóa một lịch biểu |
| `listOperations()` | Các biên nhận sao lưu và khôi phục đang chờ xử lý, bao gồm các bản sao lưu không xác định đã được rà soát |
| `getOperation({id})` | Đọc một biên nhận thao tác được lưu giữ, hoặc `null` khi không tồn tại |
| `cancelOperation({id, revision})` | Yêu cầu hủy đúng phiên bản thao tác đã rà soát |
| `reconcileOperation({id, revision})` | Kiểm tra bằng chứng thực thi được lưu giữ sau khi mất quyền sở hữu backend; không bao giờ phát lại hiệu ứng |
| `acknowledgeUnknownBackup({id, revision, reason})` | Ghi nhận quyết định của quản trị viên cho phép tạo bản sao lưu mới trong khi vẫn giữ nguyên kết quả không xác định và hạn chế khôi phục; có từ phiên bản 0.4.13 |

Được điều khiển bởi các lệnh `omnitron backup`. Các thao tác đọc (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) yêu cầu quyền
`viewer`; mọi thao tác thay đổi trạng thái đều yêu cầu `admin`.

Một ID thao tác định danh một lần thử;
việc tái sử dụng nó không thực thi lại quá trình sao lưu hoặc khôi phục. Đọc biên nhận mới nhất
trước khi hủy hoặc đối soát: phiên bản đã thay đổi sẽ bị từ chối. Việc hủy
có thể trả về `cancelling` hoặc `unknown` khi chưa xác nhận hoàn tất, và không
hoàn tác các bản ghi cơ sở dữ liệu đã được áp dụng bởi quá trình khôi phục. Đối soát quan sát
tài nguyên thực thi được ghi nhận; nó không thể suy đoán thành công từ một tiến trình đã biến mất hoặc
phát lại một thao tác chưa được xác nhận. Rà soát hành chính ghi nhận tác nhân đã xác thực
và phiên bản chính xác; nó không chứng nhận tệp lưu trữ hay dừng trình thực thi. Xem
[rà soát bản sao lưu không xác định](./cli.md#backup-unknown-review) để biết điều kiện chấp nhận trực tuyến/ngoại tuyến
và yêu cầu runtime tương thích.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Truy cập tương thích tới các bản ghi thao tác theo từng ứng dụng cũ.

| Phương thức | Tác dụng |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Từ chối: hãy dùng quy trình triển khai bản phát hành/stack |
| `rollback({app, deployedBy?})` | Từ chối trước bất kỳ thay đổi nào; chọn bản phát hành trước đó thông qua quy trình stack |
| `getHistory({app?, limit?})` | Các bản ghi thao tác cũ được giữ lại; nhãn không phải là bằng chứng artifact |
| `listDeployableApps()` | Danh sách rỗng: không có trình thực thi artifact theo từng ứng dụng nào được cài đặt |

Các nhãn chiến lược lịch sử được giữ lại dưới dạng các yêu cầu đã ghi nhận, không phải bằng chứng về một đợt triển khai đã được thực hiện.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Khám phá các mục tiêu do Omnitron quản lý trên Docker và SSH.

| Phương thức | Tác dụng |
| ------ | ------ |
| `discoverContainers()` | Quét Docker cục bộ |
| `discoverNodes({hosts})` | Quét SSH các host được chỉ định |
| `scanAll()` | Quét kết hợp |

Được sử dụng bởi `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus sự kiện liên tiến trình qua Netron. Ứng dụng web đăng ký tại đây để
cập nhật giao diện trực tiếp.

| Phương thức | Tác dụng |
| ------ | ------ |
| `subscribe({channels, ...})` | Đăng ký một subscriber; trả về `subscriberId` |
| `unsubscribe()` | Hủy đăng ký thuộc sở hữu của kết nối đang gọi |
| `getStats()` | Số lượng subscriber |

Cả ba phương thức đều cho phép viewer. Việc phát sự kiện là nội bộ của daemon.

Các hằng số kênh có kiểu và payload sự kiện được xuất từ
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — bao gồm `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, cùng các kiểu `DaemonEvent<T>` và `EventChannel`):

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

Các thao tác đội máy liên node: đăng ký node, rút tải, thiết lập vai trò.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listNodes()` | Tất cả các node đã đăng ký |
| `getNode({nodeId})` | Kiểm tra một node |
| `getSummary()` | Tổng hợp tình trạng / số lượng |
| `registerNode(registration)` | Thêm một node vào đội máy |
| `removeNode({nodeId})` | Xóa |
| `setRole({nodeId, role})` | Nâng cấp / hạ cấp vai trò của một node |
| `drainNode({nodeId})` | Rút các workload khỏi một node |

Các thao tác đọc (`listNodes`, `getNode`, `getSummary`) kiểm soát quyền theo `viewer`;
các thao tác thay đổi (`registerNode`, `removeNode`, `setRole`, `drainNode`)
theo `operator`. Bộ lập lịch ghi nhận trạng thái hoạt động cục bộ đối với bản đăng ký của chính nó.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Các phép dò sức khỏe chủ động — chạy kiểm tra HTTP / TCP / DB theo yêu cầu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `checkApp({appName, port?})` | Dò một ứng dụng |
| `checkApps()` | Dò mọi ứng dụng |
| `checkInfrastructure()` | Dò Postgres / Redis / v.v. |
| `checkAll()` | Báo cáo sức khỏe toàn nền tảng |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Kho lưu trữ hạ tầng đã cấp phát, điều khiển container và ingress thuộc sở hữu của host.

| Phương thức | Tác dụng |
| ------ | ------ |
| `getState()` | Toàn bộ trạng thái hạ tầng (container, biến môi trường, mạng) |
| `listContainers()` | Tất cả container được quản lý |
| `getConnectionInfo({service})` | Host / cổng / thông tin xác thực đã phân giải cho một dịch vụ logic |
| `getContainerLogs({container, tail?})` | Xem các dòng log cuối của một container |
| `startContainer({container, expectedContainerId?})` | Khởi động một container được quản lý (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Dừng một container được quản lý (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Xóa một container được quản lý (`ManagedContainerTarget`) |
| `reviewStack` | Kiểm tra hạ tầng stack hiện có để bảo toàn mà không đối chiếu lại nó |
| `provisionStack` / `inspectHostServices` | Đối chiếu hoặc kiểm tra hạ tầng trên host đang thực thi |
| `observeHostStartup` | Thăm dò các đơn vị host đã chọn mà không đọc dòng lệnh, log hoặc thông tin xác thực |
| `selectGatewayModule` | Xác minh và chọn module Lua đã được rà soát trên một gateway được giữ lại trong quá trình dừng của bên nhận |
| `configureHostIngress` / `getHostIngress` | Cấu hình quyền sở hữu ingress hoặc đọc trạng thái đã cấu hình/quan sát được |
| `checkHostIngress` / `validateHostIngress` | Kiểm tra thay đổi được đề xuất và xác thực các đầu vào công bố |
| `applyHostIngress` / `removeHostIngress` | Công bố hoặc gỡ bỏ ingress của một chủ sở hữu kèm kiểm tra thế hệ |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Khôi phục một chủ sở hữu hoặc đảo ngược việc tiếp quản bằng thế hệ kỳ vọng |
| `recoverHostIngress` | Khôi phục một lần công bố ingress bị gián đoạn |

Viewer có thể đọc danh mục và log. Việc khởi động, dừng và xóa container
yêu cầu operator hoặc administrator. Chi tiết kết nối, cấp phát, kiểm tra
host và chọn gateway cho phép operator, administrator và các máy đã xác thực.
Cấu hình ingress, hoàn tác tiếp quản và khôi phục yêu cầu `admin`
hoặc `service_role`. Một thông tin xác thực dịch vụ chỉ cấp quyền cho các phương thức cho phép nó.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Tích hợp Kubernetes.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Liệt kê các pod |
| `getPod({name, namespace?})` | Một pod |
| `deletePod({name, namespace?})` | Xóa pod |
| `getPodLogs({name, namespace?, tail?})` | Xem các dòng log cuối |
| `listDeployments({namespace?})` | Liệt kê các deployment |
| `scaleDeployment({name, replicas, namespace?})` | Co giãn số lượng bản sao |
| `restartDeployment({name, namespace?})` | Khởi động lại cuốn chiếu |
| `listServices({namespace?})` | Liệt kê các dịch vụ |
| `execInPod({pod, command, namespace?})` | Chạy lệnh trong pod |

Được điều khiển bởi `omnitron k8s ...`. Mọi phương thức đều yêu cầu `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Truy vấn + truyền phát log.

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc log |
| `getLogStats()` | Thống kê dung lượng + xoay vòng log theo từng ứng dụng |
| `getIngestionStats()` | Tổng số đã nạp / bị loại bỏ và độ sâu bộ đệm |
| `streamLogs({app?, level?, search?, tail?, since?})` | `tail` mục cuối cùng, từ cũ nhất đến mới nhất (mặc định 100) |
| `readLocalLaunchLogs({app, ...})` | Đọc các tệp khởi chạy stdout/stderr cục bộ (`service_role`) |

`omnitron logs` gọi `queryLogs` hoặc `streamLogs`. Lưu ý rằng
bộ lọc toàn văn là `search`, không phải `grep`, và `streamLogs` là một
lần thăm dò — nó trả về một trang kết thúc tại thời điểm hiện tại, không giữ
một đăng ký mở.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Sử dụng `OmnitronNodes` để kiểm tra một máy đã đăng ký, xem lịch sử sức khỏe hoặc quản lý phần mềm của nó. Xem [Phân phối và khôi phục Linux](./cluster.md#linux-system-delivery) để biết thứ tự các thao tác.

| Nhóm phương thức | Phương thức |
| --------------- | ------- |
| Kho lưu trữ | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kiểm tra | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Lịch sử | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Khác | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon từ xa | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh và đo từ xa | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Sửa chữa lịch sử (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Thao tác gói | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Diễn tập gửi cảnh báo](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Khôi phục giai đoạn thụ động | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Phân phối và kích hoạt hệ thống | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Nâng cấp | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Triển khai backend được quản lý | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Bao gồm cơ chế thanh thời gian hoạt động mà ứng dụng web dùng để vẽ
các thanh khả dụng màu xanh lá/vàng/đỏ.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Tự động hóa Xec và shell, được dùng chung bởi Console, CLI và MCP cục bộ. Từ Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` và các ID lượt chạy ổn định do bên gọi tạo dùng chung một hợp đồng thực thi bền vững. Mọi phương thức đều yêu cầu `admin`; một phiên người dùng được xác thực lại tại ranh giới dịch vụ. Các thao tác thay đổi phải ghi nhận ý định kiểm toán trước khi có hiệu lực.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createPipeline(definition)` | Định nghĩa một pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Thay thế có điều kiện định nghĩa đã được rà soát, giữ nguyên ID và lịch sử lượt chạy của nó |
| `getPipeline({id})` | Đọc một pipeline, phiên bản của nó và khả năng cập nhật có điều kiện |
| `listPipelines()` | Liệt kê tất cả các định nghĩa đã đăng ký |
| `listWorkspace({project, stack?, limit?})` | Trả về các định nghĩa và tóm tắt lượt chạy lịch sử cho không gian làm việc đã chọn. Các định nghĩa sử dụng mục tiêu hiện tại của chúng và các lượt chạy sử dụng mục tiêu được ghi nhận lúc tiếp nhận. |
| `deletePipeline({id})` | Xóa một pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Lưu bền vững một yêu cầu ổn định mà không thực thi nó |
| `startRun({runId, expectedDigest, params?})` | Nhận xử lý yêu cầu đã được rà soát một lần, hoặc khôi phục biên nhận hiện có của nó |
| `resumeRun({runId, expectedDigest, params?})` | Tiếp tục điểm kiểm tra đã được rà soát, bảo toàn phần việc đã hoàn thành và chặn các tác động không chắc chắn |
| `reconcileRun({runId})` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối, giữ nguyên trạng thái hội tụ của mục tiêu hoặc kết quả không xác định |
| `executePipeline({runId, id, expectedRevision, params?})` | Chuẩn bị và bắt đầu thông qua cùng một hợp đồng ID lượt chạy ổn định |
| `cancelRun({runId})` | Yêu cầu hủy và chờ tiến trình thực thi thuộc sở hữu |
| `getRunStatus({runId})` | Một lượt chạy kèm đầu ra theo từng bước có giới hạn và thông tin chẩn đoán |
| `listRuns({pipelineId?, limit?})` | Tóm tắt lịch sử có giới hạn; loại trừ đầu ra của bước và các tham số |
| `inspectPhysicalRestore({project, stack, ...})` | Kiểm tra một cuộc diễn tập khôi phục PostgreSQL vật lý và bằng chứng đã ghi nhận của nó |

Xem [Tự động hóa Xec](./automation.md) để biết giới hạn thực thi, rà soát phiên bản, hủy bỏ và khôi phục lỗi. Một bước `kind: "release"` mang theo một `PipelineReleaseTarget`: dự án đã đăng ký, stack, ứng dụng, danh tính artifact nguồn tạo và điểm vào đã biên dịch tương đối với gói. Chủ sở hữu thường trú đã xác minh cung cấp tệp thực thi. Các bản ghi `PipelineReleaseExecution` theo từng lần thử giữ bằng chứng cài đặt và chủ sở hữu quan sát được tách biệt khỏi định nghĩa đã lưu. Xem [các bước phát hành được ghim](./automation.md#execute-a-pinned-release). Một tiến trình con không phải là sandbox cho mã tác nhân không đáng tin cậy.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` chỉ dành cho admin: nó thu thập các khai báo bootstrap trong các tiến trình con có giới hạn và lưu trữ snapshot thành công gần nhất.
Nó trả về `refreshed` và các lỗi `failures` theo từng ứng dụng, đồng thời giữ lại metadata trước đó khi gặp lỗi. Quyền viewer với `getTopology` và `getTopologyWorkspace` báo cáo nguồn khai báo, thời điểm thu thập và các cảnh báo về phạm vi bao phủ mà không import mã bootstrap. Xem [phạm vi bao phủ khai báo](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` là một thao tác đọc tường minh dành cho viewer. Nó so sánh hàm băm và số byte của các gói lưu trữ được giữ lại với danh mục bản phát hành (release catalog), báo cáo các điểm đầu vào đã cài đặt bị chỉnh sửa và metadata build của framework, đồng thời không bao giờ tạo biên nhận khởi chạy. Thao tác tương ứng trên node, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, chấp nhận các khóa kiểm kê chủ sở hữu chuẩn và cho phép người đọc là con người cùng các danh tính dịch vụ cụm đã xác thực. Cả hai đều chỉ đọc, có giới hạn và không xuất hiện trong luồng thăm dò trạng thái. Xem [bằng chứng bản phát hành](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` là một thao tác dành cho viewer. Nó trả về các bước kiểm tra điều kiện tiên quyết có gắn dấu thời gian, các thay đổi dự kiến và phạm vi bao phủ chưa được xác minh một cách tường minh mà không cần cấp phát tài nguyên hay import các bootstrap của ứng dụng. Các tên cấu hình được import sẽ phân giải về cùng phạm vi runtime như khi Start; báo cáo giữ nguyên tên project và stack công khai. Các tác vụ đọc đồng thời sẽ dùng chung một phiên kiểm tra đang chạy. Xem [mức độ sẵn sàng trước khi khởi chạy](./console.md#stacks).

Bảng đăng ký project và stack cung cấp các bước kiểm tra bản phát hành, thao tác tài khoản, quyền sở hữu hạ tầng và biên nhận vòng đời theo từng node.

| Danh mục phương thức | Các phương thức |
| --------------- | ------- |
| Dự án | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Ứng dụng dự án và topology | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Không gian làm việc mục tiêu | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Danh mục stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Vòng đời | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Quyền sở hữu hạ tầng | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Cấu hình host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Tài khoản stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Dừng và khôi phục phía node nhận | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Định tuyến và bàn giao phía node nhận | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Phân bổ vị trí (Placement) | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Chuẩn bị bản phát hành | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration và khôi phục | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Triển khai | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
chỉ dành cho admin. Khi không có `review`, nó xem trước thao tác tải lại gateway từ working tree cục bộ cho một thay đổi `lua/*.lua` duy nhất giữa hai Git commit 40 ký tự khác nhau trên bản checkout được mount và container được giữ lại (`operation: 'reload'` hoặc `'adopt'`). Truyền `retainedStop` (UUID v4 viết thường của lệnh dừng `--keep-infrastructure` đã hoàn tất hiện tại trên một stack cục bộ đã tắt) sẽ xem xét một gateway checkout nguội mà không khởi chạy ứng dụng (`savedStart: null`, `launch: 'separate-review-required'`). Truyền chuỗi digest SHA-256 64 ký tự `review` được trả về sẽ áp dụng chính xác quá trình chuyển đổi đó và ghi nhật ký kiểm toán `project.infrastructure.reload-gateway` (bao gồm cả `retainedStop` nếu có) mà không ghi lại đường dẫn cục bộ, nội dung tệp hay các quan sát worker.

`reviewGatewayPreparation` và `retryPublishedApplications` (cả hai đều chỉ dành cho admin) điều phối quá trình khôi phục đã được xem xét sau khi một lần tải lên gateway trực tiếp bị từ chối.
`reviewGatewayPreparation` xác minh cả hai cây ứng dụng đã cài đặt, bộ chọn trực tiếp, thế hệ đang phục vụ và bằng chứng từ chối dưới một host lease, trả về `{ gatewayReview }`. Truyền `gatewayReview` vào `retryPublishedApplications` sẽ thực hiện một lần thử lại chỉ dành cho nội dung tĩnh duy nhất mà không cài đặt lại ứng dụng, không thay đổi bộ chọn hoặc tải lại gateway.

`updateProject({ name, path })` thay đổi vị trí đã đăng ký trong khi vẫn giữ nguyên tên project, lịch sử đăng ký, cài đặt stack được bật và namespace của workspace.
Tên thư mục cơ sở (basename) không phải là yêu cầu đổi tên. Hãy dừng các stack đang chạy hoặc đang khởi động trước khi di chuyển một project sang thư mục bản phát hành khác. Cấu hình được tải lại từ đường dẫn mới ở lần khởi động tiếp theo. Một đường dẫn bị từ chối sẽ giữ nguyên thông tin đăng ký như cũ.
Hãy sử dụng một thư mục bản phát hành bất biến cho các bản cập nhật; nếu không, một symlink `current` có thể thay đổi sẽ khiến định nghĩa tiến trình và danh tính gói đã cài đặt không khớp nhau.

Phân quyền (Roles): tất cả các thao tác đọc (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) yêu cầu quyền `viewer`; `startStack`, `stopStack` và `resumeInstalledStack` yêu cầu `operator`; các thao tác CRUD project (`addProject`, `updateProject`, `removeProject`) và CRUD stack (`createStack`, `deleteStack`) yêu cầu `admin`. Các thao tác thay đổi mục tiêu (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) cũng yêu cầu `admin`. Chúng lưu trữ ý định mục tiêu, không phải cấu hình triển khai thực thi được. Xem [hợp đồng workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` và
`stopStack({ project, stack, review?, keepInfrastructure? })` dùng chung cùng một chế độ boolean nghiêm ngặt. Nếu bỏ qua hoặc đặt là `false`, các container của stack sẽ bị xóa sau khi các ứng dụng dừng; `true` sẽ giữ lại chúng cùng quyền sở hữu tương ứng. Chuỗi, số và `null` đều không hợp lệ. Chế độ này là một phần của review digest, kế hoạch node và giấy phép cụm đã ký; việc chuyển đổi chế độ sẽ làm mất hiệu lực bản xem xét. Một biên nhận giữ lại đã xác nhận sẽ ghi nhận `keepInfrastructure: true`, `keptContainers` và danh sách `removedContainers` rỗng. Thuộc tính công khai `stopOperation.keepInfrastructure` giữ chế độ đã chọn xuyên suốt các lần tải lại trang và backend. Việc giữ lại giúp bảo toàn lựa chọn bản phát hành nhưng vô hiệu hóa tự động khởi động ứng dụng, tương tự như một lần dừng hoàn toàn. Nó không tạo thêm đường dẫn thực thi chỉ dành cho quản trị viên hay cấp quyền thay đổi cho viewer.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Thao tác CRUD secret đã mã hóa.

| Phương thức | Tác dụng |
| ------ | ------ |
| `get({key})` | Giải mã và đọc một secret |
| `set({key, value})` | Mã hóa và lưu trữ |
| `delete({key})` | Xóa |
| `list()` | Liệt kê các khóa (ẩn giá trị) |
| `generate({key, bytes?, encoding?})` | Tạo và lưu trữ một secret ngẫu nhiên mà không trả về plaintext của nó |
| `copy({from, to})` | Sao chép một secret giữa các khóa vault mà không làm lộ plaintext của nó |

Luôn được bảo vệ bởi vai trò `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Đồng bộ hóa trạng thái giữa các daemon (service-to-service, được sử dụng ở chế độ cluster).

| Phương thức | Tác dụng |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Kéo dữ liệu đồng bộ đang chờ xử lý |
| `issueAlertDrill()` | Đưa một sự cố thử nghiệm có đánh dấu vào hàng đợi trên worker cho controller đã xác thực |
| `inspectAlertDrill(ticket)` | Đọc bằng chứng phía worker cho ticket ban đầu. Cả hai phương thức diễn tập đều yêu cầu `service_role`. |
| `ackDrained({ids})` | Xác nhận những gì bên gọi đã tiếp nhận bền vững |
| `getSyncStatus()` | Trạng thái đồng bộ hiện tại |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Đọc một trang có giới hạn các số liệu lịch sử được giữ lại; dành cho admin hoặc danh tính dịch vụ |
| `acknowledgeReconciliation({proofs})` | Đối soát bằng chứng được giữ lại với các bằng chứng cơ sở dữ liệu gắn với payload (chỉ dành cho danh tính dịch vụ) |

`drainBuffer` và `readUnverifiedMetrics` chấp nhận quản trị viên và các máy đã xác thực. Chỉ `service_role` mới có thể xác nhận một batch đã rút hoặc đối soát bằng chứng lịch sử. Quản trị viên kiểm tra và sửa chữa các bản ghi thông qua `OmnitronNodes.reconcileNodeMetrics` trên controller. Kiểm tra là hành vi mặc định. Truyền `restore: true` để sửa chữa. Controller gắn mỗi batch với kết nối node đã xác thực của nó. Tất cả các vai trò đọc trên Console và máy đã xác thực đều có thể gọi `getSyncStatus`.

Quá trình nhân bản (replication) trong môi trường production sử dụng kết nối mesh đã xác thực của master để kéo các batch `drainBuffer` từ mỗi slave. Master tiếp nhận một batch trước khi gọi `ackDrained`; các mục đang chờ xử lý vẫn sẵn sàng để thử lại cho đến khi được xác nhận. Các mục bị từ chối vẫn ở trạng thái chờ xử lý. Các mục bị loại bỏ vĩnh viễn được ghi log ở mức lỗi và được xác nhận một cách tường minh.

Hãy kiểm tra các mục đang chờ xử lý, lần xác nhận cuối cùng, khả năng kết nối tới node và log của mesh khi chẩn đoán quá trình nhân bản. Một kết quả đọc không khả dụng đồng nghĩa với chưa xác định, không phải là hàng đợi rỗng.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Kiểm kê máy chủ (Host inventory).

| Phương thức | Tác dụng |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | CPU, bộ nhớ, các điểm mount, giao diện mạng ngoài, container của host và daemon đang chạy. Một lượt đọc mới sẽ chờ một lần thu thập dùng chung khi snapshot trong bộ nhớ đệm đã cũ. |

Ứng dụng web sử dụng phương thức này cho thẻ thông tin host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Phương thức | Vai trò | Tác dụng |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Thống kê relay cho các trình đọc được ủy quyền và các nút máy ngang hàng trên master |
| `previewReset({ scope })` | `admin` | Xem trước kích thước các bảng bị ảnh hưởng (`TelemetryResetPreview`) và cấp một UUID duyệt dùng một lần có hiệu lực trong 2 phút |
| `resetHistory({ scope, review })` | `admin` | Xác minh lượt duyệt đã gắn kết, cắt rỗng các bảng đã chọn và ghi nhận biên nhận kiểm toán `telemetry.reset` trong một giao dịch duy nhất (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Tra cứu `TelemetryResetResult` đã ghi nhận (hoặc `null`) sau khi phản hồi xác nhận bị thất lạc |

Các worker sử dụng giao thức `OmnitronSync` đã xác thực để sao chép log và metric; một controller xác nhận dữ liệu đã được ghi nhận (xem [bằng chứng sao chép](./cluster.md)).

Các thao tác đặt lại yêu cầu một PostgreSQL controller có bật lưu trữ kiểm toán (các worker/slave và các daemon chỉ dùng SQLite sẽ từ chối chúng). Mỗi lượt duyệt được gắn kết với `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) của người gọi và danh tính cơ sở dữ liệu/bảng (`oid` và `pg_relation_filenode`), hết hạn sau 120 giây và được tiêu thụ trước khi quá trình thực thi cơ sở dữ liệu bắt đầu.

Các DTO dùng chung và trình kiểm tra kiểu tại thời điểm chạy được export từ `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` và `isTelemetryResetResult`. Xem [`omnitron telemetry reset`](./cli.md#telemetry-reset) và [Đặt lại lịch sử telemetry](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Các controller, worker và daemon độc lập báo cáo trạng thái tham gia của chúng. Một controller đã đăng ký còn báo cáo thêm hợp đồng thuê (lease) PostgreSQL của nó.

| Phương thức | Tác dụng |
| --- | --- |
| `getClusterState()` | Thẩm quyền, lý do, epoch bền vững, độ mới của lease, leader được quan sát và số lượng peer |
| `stepDown()` | Tự hạ cấp cục bộ và giải phóng epoch của controller này |
| `isLeader()` | Cho biết node này có đang giữ một lease còn mới đã được xác nhận hay không |

Mọi thao tác đọc đều yêu cầu quyền viewer/operator/admin hoặc danh tính dịch vụ control-plane. Thao tác step-down yêu cầu quản trị viên. Các phương thức bỏ phiếu và heartbeat ẩn danh trước đây đã bị loại bỏ. Một quan sát lease không phải là rào chắn cho các tác động từ xa; xem [điều phối cụm](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Thu thập + truy vấn trace phân tán.

| Phương thức | Tác dụng |
| ------ | ------ |
| `ingestSpan(span)` | Đẩy vào một span đơn lẻ |
| `ingestBatch({spans})` | Đẩy vào nhiều span |
| `getTrace({traceId})` | Lấy một trace |
| `queryTraces(filter)` | Lọc theo dịch vụ / thời lượng / trạng thái / khoảng thời gian |
| `getServiceMap()` | Cấu trúc liên kết gọi dịch vụ được suy xuất |

## Tóm tắt vai trò xác thực {#auth-role-recap}

| Vai trò     | Thành viên                         | Khả năng điển hình |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Kiểm tra chỉ đọc |
| `operator`  | `operator`, `admin`                | Vòng đời + mở rộng quy mô |
| `admin`     | Chỉ `admin`                        | Thực thi tùy ý, tự động hóa, SSH, tắt hệ thống, secrets, thay đổi vai trò |
| ẩn danh     | bất kỳ ai có quyền truy cập socket | `ping` và các endpoint đăng nhập/phiên công khai |

Các phương thức trên cùng một dịch vụ có thể có vai trò khác nhau:
- `OmnitronAuth.signIn` là ẩn danh; `OmnitronAuth.getActiveSessions` yêu cầu bất kỳ người gọi đã xác thực nào (`@Public({ auth: true })`), thao tác trên chính danh tính của người gọi — không giới hạn chỉ admin.
- `OmnitronProject.listProjects` là viewer; `OmnitronProject.startStack` là operator; `OmnitronProject.deleteStack` là admin.

## Truy vấn một dịch vụ từ mã nguồn của bạn {#querying-a-service-from-your-code}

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

Đoạn mã tương tự cũng hoạt động với một daemon từ xa bằng cách thay đổi URL (`tcp://server:9700`).

### Khai báo khởi động chỉ nhận yêu cầu — `defineRequestOnly` {#define-request-only}

Khi một artifact khởi động đã niêm phong phải tiếp nhận yêu cầu trên một mức lệch cổng được dịch chuyển trong khi trì hoãn các tác vụ nền gây hiệu ứng phụ cho đến khi được xác minh tường minh, hãy export định nghĩa của nó bằng `defineRequestOnly(input, spec)` từ `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Hàm này lọc bỏ các module chỉ chạy nền không có cổng lắng nghe hoặc cấu trúc liên kết lộ ra ngoài, áp dụng `spec.portOffset`, và niêm phong các hook vòng đời để các trình đọc metadata và chủ sở hữu tiến trình thông thường không thể vô tình khởi chạy các worker bị trì hoãn.

## Các phản mẫu {#anti-patterns}

- **Gọi các phương thức thay đổi trạng thái qua mặt phẳng TCP công khai mà không có RBAC.** Các phương thức cấp operator làm thay đổi trạng thái ứng dụng — chỉ lộ chúng phía sau cơ chế xác thực phù hợp.
- **Thực hiện các cuộc gọi chạy lâu trên RPC.** Một số phương thức (triển khai, khôi phục bản sao lưu) có thể chạy trong nhiều phút — hãy ưu tiên mẫu fire-and-forget (khởi chạy tác vụ; thăm dò trạng thái) thay vì giữ một RPC kéo dài.
- **Gửi telemetry chưa xác thực tới daemon.** Các worker được quản lý giữ lại các mục sao chép trong outbox của chúng. Giám sát quá trình phân phối thông qua node đã đăng ký và các biên nhận lưu trữ bền vững của nó.
- **Coi `OmnitronSync` như một API công khai.** Đây là lớp kết nối nội bộ giữa daemon với daemon. Hình dạng của nó có thể thay đổi giữa các bản phát hành mà không cần báo trước.

## Các dịch vụ phát hành và kiểm toán {#release-and-audit-services}

`OmnitronRelease` cung cấp `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` và `deployments`. Operator có thể sử dụng `previewTests` để kiểm tra danh sách bài kiểm thử được chọn tại bản sửa đổi dự án được yêu cầu trước khi bắt đầu một bản dựng. Quá trình thực thi bản dựng và trạng thái artifact tách biệt khỏi lịch sử triển khai. Xem [Phát hành và xác minh](./releases.md) để biết quy trình làm việc.

`OmnitronAudit` cung cấp `available` và `list`, cả hai đều được giới hạn cho quản trị viên. Hãy kiểm tra tính khả dụng trước khi diễn giải một kết quả rỗng là bằng chứng cho thấy không có thao tác nào đã diễn ra. Nhật ký kiểm toán ghi lại ai đã yêu cầu các thay đổi trên control-plane và kết quả của chúng.

## Quản trị Console và SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Xem [Truy cập Console](./access.md) để biết về giao dịch, kiểm toán và thu hồi quyền.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Xem [Không gian làm việc SSH](./terminal.md) để biết về quyền sở hữu, xác minh host và I/O nhị phân có giới hạn. Cả hai dịch vụ đều được đăng ký trên một master; chúng không phải là các API quản lý người dùng ứng dụng.

## Các phương thức dịch vụ daemon bổ sung {#additional-daemon-service-methods}

| Dịch vụ | Phương thức công khai |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Các dịch vụ không gian làm việc tệp {#file-workspace-services}

| Tệp | ID dịch vụ | Phương thức | Cổng kiểm tra vai trò |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + phiên người dùng trực tiếp / CLI cục bộ tin cậy |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | danh tính dịch vụ mesh đã xác thực |

`OmnitronFiles` là API quản trị viên chỉ có trên master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Mỗi cuộc gọi đều xác thực lại thẩm quyền con người; các thao tác thay đổi dữ liệu và đọc nội dung đều yêu cầu mục đích kiểm toán.

`OmnitronFileNode.invoke` chạy trên mỗi node và chỉ chấp nhận giao thức tệp định kiểu v1 cho các nút ngang hàng dịch vụ control-plane đã xác thực. Nó triển khai quyền truy cập hệ điều hành, vùng đệm riêng tư và các biên nhận ghi bền vững. Nó không phải là một proxy RPC cho trình duyệt hay ứng dụng. Xem [Không gian làm việc tệp](./files.md).


Các thao tác dừng, tiếp tục, định tuyến và bàn giao phía bên nhận trong `OmnitronProject` chỉ chấp nhận thông tin xác thực máy đã được xác thực. `stopStack` và `resumeInstalledStack` điều phối chúng thay mặt cho một operator. Các node xác minh quyền sở hữu và điều kiện tiếp nhận trước khi áp dụng tác động. Các biên nhận bền vững của chúng vẫn khả dụng cho controller sau một sự cố gián đoạn truyền tải.

`OmnitronProject` cũng điều phối các quá trình di trú PostgreSQL bổ sung đã được duyệt thông qua sáu phương thức (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), ủy quyền việc rào chắn ghi và lưu trữ kết quả bền vững cho dịch vụ Unix-socket cục bộ độc lập `OmnitronPreservedDataOwner` của bên nhận (`serveMigrationDataOwner` từ `@omnitron-dev/omnitron/recovery-review`). Bên cạnh đó, `OmnitronFlows` còn cung cấp `markNotificationsRead` (và `inboxFor` trên `notifications`) song hành cùng `OmnitronAlerts.markNotificationsRead` để đồng bộ hóa các biên nhận đã đọc hộp thư riêng tư qua Netron (`daemon.inbox_changed`). Các thao tác thay đổi container trên `OmnitronInfra` chấp nhận `ManagedContainerTarget` (`expectedContainerId`) để một hành động cũ không thể tác động lên một container đã được tạo lại. Xem [Di trú PostgreSQL bổ sung đã được duyệt](./migrations.md#reviewed-additive-postgres-migrations).

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — dịch vụ `OmnitronDaemon` + mô hình xác thực
- [Kiến trúc](./architecture.md) — nơi các dịch vụ này hoạt động
- [CLI](./cli.md) — hầu hết các lệnh ánh xạ trực tiếp tới một phương thức tại đây
- [Console](./console.md) — ứng dụng web sử dụng chính các dịch vụ này
