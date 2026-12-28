---
sidebar_position: 6
id: "vi/omnitron/services-reference"
slug: "/vi/docs/omnitron/services-reference"
title: "Tham chiếu dịch vụ"
description: "Mọi dịch vụ RPC được daemon cung cấp — tên, phương thức và vai trò."
locale: "vi"
canonicalId: "omnitron/services-reference"
canonicalSha256: "6779cee7f73337f9"
---

# Tham chiếu dịch vụ {#services-reference}

Tra cứu ID dịch vụ và số lượng phương thức công khai cho [mã nguồn được lập chỉ mục](../reference/api-index.mdx) bên dưới. Vai trò, các giới hạn tầng truyền tải và các module được bật quyết định những lời gọi mà client có thể thực hiện. Quản trị viên cục bộ và peer đã đăng ký sử dụng các dịch vụ khác nhau để xem xét việc chuyển giao luồng. [Xác thực daemon](./daemon.md#auth-flow)

Kiểm tra lại trang này từ thư mục gốc của kho lưu trữ trang web, thay thế đường dẫn mẫu
bằng bản checkout mã nguồn Omni bạn đã lấy riêng:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Quá trình kiểm tra đọc từng lớp dịch vụ cùng các phương thức `@Public` riêng của nó từ daemon và dịch vụ sức khỏe Titan được nhập vào, sau đó so sánh chúng với bảng. Xem
[hướng dẫn checkout mã nguồn](../community/contributing.md#work-on-the-documentation).

## Mục lục nhanh {#quick-index}

| Tệp | ID dịch vụ (Netron) | Phương thức | Cổng vai trò (thông thường) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | đọc mặt phẳng điều khiển (trạng thái); quản trị viên Unix cục bộ (địa chỉ điều khiển và phát hành Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (quyền hiệu lực) + admin (tài khoản) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (đọc + biên nhận đã đọc của chính mình) + operator (thay đổi) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | hỗn hợp (5 allowAnonymous; 2 đã xác thực) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (đọc) + admin (thay đổi) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (lịch sử) + operator (triển khai/khôi phục phiên bản trước) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (đăng ký, hủy đăng ký, thống kê) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Viewer đọc và operator thay đổi danh mục |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator xem trước đồ thị và gửi đề xuất phòng. Quản trị viên quản lý kích hoạt, phân phối và biên nhận đã đọc. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Quản trị viên chuẩn bị, mời, thu hồi, phân phối và kiểm tra biên nhận của controller tiếp nhận. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Danh tính dịch vụ đã đăng ký và xét duyệt truyền tải cho kiểm tra ngang hàng và biên nhận. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Danh mục cho viewer, điều khiển container cho operator, các thao tác máy chủ và gateway bị hạn chế |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer cho truy vấn nhật ký và thống kê, `service_role` cho `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Danh mục cho viewer, thao tác bundle cho operator, sửa chữa, diễn tập và chuyển trạng thái hệ thống cho admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Mỗi thao tác kiểm tra danh tính đã đăng ký, chữ ký hoặc bằng chứng riêng cho nghi thức. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Viewer đọc và xem xét, operator khởi động/dừng, quản trị viên quản lý đăng ký, tải lại gateway cục bộ, các migration PostgreSQL bổ sung đã được duyệt và giao thức bên nhận thông tin xác thực máy |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Danh mục cho viewer, xem trước kiểm thử, nhật ký, build và chứng thực cho operator, dọn dẹp và ghi đè cho admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Quản trị viên thực thể qua Unix socket cục bộ riêng tư. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Thao tác phòng của operator, công cụ theo lượt và các bộ chuyển đổi kết nối cục bộ. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Đọc mặt phẳng điều khiển, sửa chữa bị hạn chế và các thao tác diễn tập chỉ dành cho máy |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (đọc); operator/admin (nạp dữ liệu) |

Việc tham gia cụm (cluster) được cung cấp trên các controller, worker và daemon độc lập:

| Tệp | ID dịch vụ (Netron) | Phương thức | Cổng vai trò |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | đọc đã xác thực và nhường quyền của quản trị viên |

Cùng với supervisor lõi:

| Tệp | ID dịch vụ | Phương thức | Cổng vai trò |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | hỗn hợp — xem [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon cung cấp facade metrics được bảo vệ theo vai trò và nhập dịch vụ sức khỏe Titan:

| Tệp | ID dịch vụ | Phương thức | Cổng vai trò |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Đọc cho viewer/mặt phẳng điều khiển (bao gồm `getStorageStatus`); `flush` cho operator/mặt phẳng điều khiển; `cleanup` và `evictApp` cho admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` và `ready` công khai, 5 phương thức chi tiết yêu cầu quyền đọc mặt phẳng điều khiển |

`OmnitronMetrics` yêu cầu xác thực quyền cho mọi phương thức. Dùng `omnitron doctor` để kiểm tra những phương thức chẩn đoán nào mà một daemon cụ thể đang mở cho kết nối chưa xác thực. Công cụ này báo cáo phạm vi tiếp xúc quan sát được dưới dạng `auth.anonymous-surface`.

## Quy ước đặt tên {#naming-convention}

Hầu hết ID dịch vụ đều dùng dạng PascalCase `Omnitron<Subsystem>` và không có
hậu tố phiên bản. `Health@1.0.0` là ngoại lệ và sẽ không được
đổi tên: ID này là dạng có phiên bản riêng của Netron, được khai báo bởi
`@omnitron-dev/titan-health` cho mọi ứng dụng nhập
module này, nên omnitron không có quyền thay đổi. Hãy truy vấn dịch vụ này kèm đầy đủ
hậu tố.

## Danh sách `availableServices` bao gồm những gì {#what-availableservices-lists}

Khi một lời gọi `query_interface` thất bại, daemon sẽ ghi log các ID mà nó đang có.
Danh sách đó là **tập cha (superset)** của trang này: các ứng dụng được quản lý đăng ký
các dịch vụ riêng của chúng vào cùng registry của Netron. Một ứng dụng có thể
đăng ký `TransformWorker` song song với các dịch vụ riêng của daemon.
Một cái tên xuất hiện trong danh sách đó không phải là bằng chứng cho thấy nó là dịch vụ của daemon, và việc nó vắng mặt
trên trang này cũng không phải là bằng chứng cho thấy có thiếu sót.

Truy vấn các dịch vụ thông qua cơ chế interface chuẩn của Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI và ứng dụng web thực hiện chính xác điều này ở tầng dưới. Các interface client có kiểu dữ liệu tĩnh (typed)
được xuất bản từ đường dẫn con `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); các dịch vụ khác có thể được truy vấn
không định kiểu thông qua `queryInterface(serviceId)`.

## Tóm tắt từng dịch vụ {#per-service-summary}

Mỗi tiểu mục liệt kê các phương thức bạn có thể gọi trực tiếp. Để biết đầy đủ
kiểu tham số và kiểu trả về, hãy tham khảo `src/services/<name>.rpc-service.ts`
và các kiểu trong `src/shared/dto/` mà nó nhập.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Quy tắc cảnh báo + phân phối cho các ngưỡng do operator định nghĩa (chỉ số
vượt quá giá trị, ứng dụng gặp sự cố N lần, v.v.).

| Phương thức | Tác dụng |
| ------ | ------ |
| `getRules()` | Tất cả quy tắc cảnh báo |
| `createRule(...)` | Định nghĩa một quy tắc mới |
| `updateRule({id, expectedRevision?, ...})` | Cập nhật một phần quy tắc (`expectedRevision` tùy chọn giúp bảo vệ trước các chỉnh sửa đồng thời) |
| `deleteRule({id, expectedRevision?})` | Xóa một quy tắc (`AlertRuleTarget` kèm `expectedRevision` tùy chọn) |
| `getEvents({ruleId?, status?, limit?})` | Các sự kiện cảnh báo đã kích hoạt |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Đánh dấu đã xác nhận |
| `getActiveAlerts({limit?, inboxFor?})` | Các cảnh báo đang kích hoạt, chưa được xử lý (truyền `inboxFor` để ánh xạ trạng thái đã đọc theo từng người dùng) |
| `markNotificationsRead({inboxFor, ids})` | Lưu bền vững biên nhận đã đọc trong hộp thư cảnh báo theo từng người dùng (`viewer`+) |
| `getSummary()` | Số lượng tổng hợp (đang mở / đã xác nhận / đã xử lý) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Xác thực người dùng, quản lý phiên và cấp phát JWT.

| Phương thức | Tác dụng |
| ------ | ------ |
| `signIn(credentials)` | Bắt đầu một phiên; trả về JWT + ID phiên |
| `validateToken({token})` | Xác minh một JWT; trả về các claim |
| `validateSession({sessionId})` | Xác minh một ID phiên |
| `refreshSession({sessionId})` | Gia hạn thời hạn phiên |
| `signOut({sessionId})` | Hủy phiên |
| `getActiveSessions()` | Liệt kê các phiên đang hoạt động của chính người gọi |
| `changePassword({oldPassword, newPassword})` | Tự đổi mật khẩu |

`signIn`, `validateToken`, `validateSession`, `refreshSession` và
`signOut` đều là `allowAnonymous` (ID phiên / token chính là
thông tin xác thực). `getActiveSessions` và `changePassword` là
`@Public({ auth: true })` — bất kỳ người gọi đã xác thực nào, thao tác trên
chính danh tính của mình (không giới hạn chỉ dành cho admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Sao lưu, khôi phục và lập lịch cho cơ sở dữ liệu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Sao lưu một lần cho một cơ sở dữ liệu |
| `createArtifactBackup({project, stack, kind, bucket?})` | Chụp lại `storage-objects` (chỉ định bucket tường minh) hoặc `tor-keys` của một stack |
| `createAllBackups(...)` | Sao lưu mọi cơ sở dữ liệu đã đăng ký |
| `createFullBackup(...)` | Sao lưu toàn bộ bao gồm cả trạng thái ngoài cơ sở dữ liệu |
| `listBackups({database?})` | Liệt kê các bản sao lưu hiện có |
| `restoreBackup({backupId, operationId?})` | Khôi phục từ một bản sao lưu |
| `deleteBackup({backupId})` | Xóa một tệp sao lưu |
| `setSchedule({database, cron})` | Cấu hình sao lưu định kỳ |
| `getSchedule({database})` | Đọc lịch trình hiện tại |
| `listSchedules()` | Mọi lịch trình đã cấu hình |
| `getBackupStatus()` | Hạn mức truyền tải cơ sở dữ liệu hiệu lực, kết quả lịch trình, các lần chạy tiếp theo và độ bao phủ stack |
| `removeSchedule({database})` | Xóa một lịch trình |
| `listOperations()` | Các biên nhận sao lưu và khôi phục đang chờ xử lý, bao gồm các bản sao lưu không xác định đã được xem xét |
| `getOperation({id})` | Đọc một biên nhận thao tác được lưu giữ, hoặc `null` khi không tồn tại |
| `cancelOperation({id, revision})` | Yêu cầu hủy đúng revision thao tác đã được xem xét |
| `reconcileOperation({id, revision})` | Kiểm tra bằng chứng thực thi được lưu giữ sau khi mất quyền sở hữu backend; không bao giờ phát lại (replay) tác động |
| `acknowledgeUnknownBackup({id, revision, reason})` | Ghi nhận quyết định của quản trị viên cho phép thực hiện bản sao lưu mới trong khi vẫn giữ nguyên kết quả không xác định và hạn chế khôi phục; khả dụng từ 0.4.13 |

Được điều khiển bởi các lệnh `omnitron backup`. Các thao tác đọc (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) yêu cầu quyền
`viewer`; mọi thao tác thay đổi dữ liệu đều yêu cầu `admin`.

Một ID thao tác xác định duy nhất một lần thử;
việc tái sử dụng ID đó sẽ không thực thi lại quá trình sao lưu hoặc khôi phục. Đọc biên nhận mới nhất
trước khi hủy hoặc đối soát: nếu revision đã thay đổi, yêu cầu sẽ bị từ chối. Thao tác hủy
có thể trả về `cancelling` hoặc `unknown` trong khi trạng thái hoàn tất chưa được xác nhận, và không
hoàn tác các ghi chép vào cơ sở dữ liệu đã được áp dụng bởi quá trình khôi phục. Thao tác đối soát quan sát
tài nguyên thực thi đã được ghi nhận; nó không thể suy đoán thành công từ một tiến trình bị thiếu hoặc
phát lại một thao tác chưa được xác nhận. Việc xem xét quản trị ghi lại chủ thể đã xác thực
và đúng revision; nó không chứng thực một bản lưu trữ hay dừng một bộ thực thi. Xem
[xem xét bản sao lưu không xác định](./cli.md#backup-unknown-review) để biết điều kiện chấp nhận trực tuyến/ngoại tuyến
và yêu cầu về runtime tương thích.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Truy cập tương thích tới các bản ghi thao tác cũ theo từng ứng dụng.

| Phương thức | Tác dụng |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Từ chối: sử dụng quy trình triển khai release/stack |
| `rollback({app, deployedBy?})` | Từ chối trước bất kỳ thay đổi nào; chọn release trước đó thông qua quy trình stack |
| `getHistory({app?, limit?})` | Các bản ghi thao tác cũ được giữ lại; các nhãn không phải là bằng chứng artifact |
| `listDeployableApps()` | Danh sách rỗng: không có trình thực thi artifact theo từng ứng dụng nào được cài đặt |

Các nhãn chiến lược lịch sử được giữ lại dưới dạng yêu cầu đã ghi nhận, không phải bằng chứng về một đợt triển khai đã được thực hiện.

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
nhận cập nhật giao diện trực tiếp.

| Phương thức | Tác dụng |
| ------ | ------ |
| `subscribe({channels, ...})` | Đăng ký một subscriber; trả về `subscriberId` |
| `unsubscribe()` | Hủy bỏ đăng ký thuộc sở hữu của kết nối đang gọi |
| `getStats()` | Số lượng subscriber |

Cả ba phương thức đều cho phép viewer. Việc phát sự kiện diễn ra nội bộ trong daemon.

Các hằng số kênh định kiểu và payload sự kiện được xuất từ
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
| `removeNode({nodeId})` | Xóa nút |
| `setRole({nodeId, role})` | Nâng cấp / hạ cấp vai trò của một nút |
| `drainNode({nodeId})` | Rút các workload ra khỏi một nút |

Các thao tác đọc (`listNodes`, `getNode`, `getSummary`) yêu cầu quyền `viewer`;
các thao tác thay đổi trạng thái (`registerNode`, `removeNode`, `setRole`, `drainNode`)
yêu cầu quyền `operator`. Bộ lập lịch ghi nhận trạng thái hoạt động cục bộ đối với bản đăng ký của chính nó.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Kiểm tra sức khỏe chủ động — chạy các kiểm tra HTTP / TCP / DB theo yêu cầu.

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
| `listContainers()` | Tất cả container được quản lý |
| `getConnectionInfo({service})` | Host / port / thông tin xác thực đã phân giải cho một dịch vụ logic |
| `getContainerLogs({container, tail?})` | Xem phần cuối log của một container |
| `startContainer({container, expectedContainerId?})` | Khởi động một container được quản lý (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Dừng một container được quản lý (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Xóa một container được quản lý (`ManagedContainerTarget`) |
| `reviewStack` | Kiểm tra hạ tầng của một stack hiện có để bảo toàn mà không đối soát lại |
| `provisionStack` / `inspectHostServices` | Đối soát hoặc kiểm tra hạ tầng trên host đang thực thi |
| `observeHostStartup` | Thăm dò các đơn vị host được chọn mà không đọc dòng lệnh, log hoặc thông tin xác thực |
| `selectGatewayModule` | Xác minh và chọn module Lua đã được rà soát trên một gateway được giữ lại trong quá trình dừng phía bên nhận |
| `configureHostIngress` / `getHostIngress` | Cấu hình quyền sở hữu ingress hoặc đọc trạng thái đã cấu hình/quan sát được |
| `checkHostIngress` / `validateHostIngress` | Kiểm tra thay đổi được đề xuất và xác thực dữ liệu đầu vào khi xuất bản |
| `applyHostIngress` / `removeHostIngress` | Xuất bản hoặc gỡ bỏ ingress của một chủ sở hữu kèm kiểm tra generation |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Khôi phục một chủ sở hữu hoặc đảo ngược một đợt tiếp quản bằng generation kỳ vọng |
| `recoverHostIngress` | Khôi phục một đợt xuất bản ingress bị gián đoạn |

Viewer có thể đọc danh mục và log. Việc khởi động, dừng và xóa container
yêu cầu operator hoặc administrator. Chi tiết kết nối, cấp phát hạ tầng,
kiểm tra host và chọn gateway cho phép operator, administrator và các máy
đã xác thực. Cấu hình ingress, rollback tiếp quản và khôi phục yêu cầu `admin`
hoặc `service_role`. Một thông tin xác thực dịch vụ chỉ cấp quyền cho các phương thức cho phép nó.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Tích hợp Kubernetes.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Liệt kê các pod |
| `getPod({name, namespace?})` | Một pod |
| `deletePod({name, namespace?})` | Xóa pod |
| `getPodLogs({name, namespace?, tail?})` | Xem phần cuối log |
| `listDeployments({namespace?})` | Liệt kê các deployment |
| `scaleDeployment({name, replicas, namespace?})` | Điều chỉnh số lượng bản sao |
| `restartDeployment({name, namespace?})` | Khởi động lại cuốn chiếu |
| `listServices({namespace?})` | Liệt kê các service |
| `execInPod({pod, command, namespace?})` | Chạy lệnh trong pod |

Được điều khiển bởi `omnitron k8s ...`. Mọi phương thức đều yêu cầu `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Truy vấn và truyền phát log.

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc log |
| `getLogStats()` | Thống kê kích thước log + xoay vòng theo từng ứng dụng |
| `getIngestionStats()` | Tổng số lượng đã tiếp nhận / bị loại bỏ và độ sâu bộ đệm |
| `streamLogs({app?, level?, search?, tail?, since?})` | `tail` mục gần nhất, theo thứ tự cũ nhất trước (mặc định 100) |
| `readLocalLaunchLogs({app, ...})` | Đọc các tệp khởi chạy stdout/stderr cục bộ (`service_role`) |

`omnitron logs` gọi `queryLogs` hoặc `streamLogs`. Lưu ý bộ lọc
toàn văn là `search`, không phải `grep`, và `streamLogs` hoạt động theo cơ chế
thăm dò (poll) — nó trả về một trang kết thúc tại thời điểm hiện tại, không giữ một
kết nối đăng ký mở liên tục.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Sử dụng `OmnitronNodes` để kiểm tra một máy đã đăng ký, xem lịch sử sức khỏe của máy hoặc quản lý phần mềm trên máy đó. Xem [Phân phối và khôi phục Linux](./cluster.md#linux-system-delivery) để biết thứ tự các thao tác.

| Nhóm phương thức | Các phương thức |
| --------------- | ------- |
| Danh mục | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kiểm tra | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Lịch sử | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Khác | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon từ xa | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh và telemetry | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Sửa chữa lịch sử (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Thao tác bundle | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Diễn tập phân phối cảnh báo](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Khôi phục giai đoạn thụ động | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Phân phối và kích hoạt hệ thống | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Nâng cấp | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Triển khai backend được quản lý | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Bao gồm cơ chế thanh thời gian hoạt động (uptime-bar) mà webapp sử dụng để vẽ
các thanh khả dụng màu xanh lá/vàng/đỏ.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Tự động hóa Xec và shell, được dùng chung bởi Console, CLI và MCP cục bộ. Từ Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` và các run ID ổn định do bên gọi tạo dùng chung một hợp đồng thực thi bền vững. Tất cả các phương thức đều yêu cầu `admin`; một phiên người dùng được xác thực lại tại ranh giới dịch vụ. Các thao tác thay đổi trạng thái phải ghi nhận ý định kiểm toán (audit intent) trước khi có hiệu lực.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createPipeline(definition)` | Định nghĩa một pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Thay thế có điều kiện định nghĩa đã rà soát, giữ nguyên ID và lịch sử chạy của nó |
| `getPipeline({id})` | Đọc một pipeline, phiên bản sửa đổi (revision) và khả năng cập nhật có điều kiện của nó |
| `listPipelines()` | Liệt kê tất cả các định nghĩa đã đăng ký |
| `listWorkspace({project, stack?, limit?})` | Trả về các định nghĩa và tóm tắt lịch sử chạy cho workspace được chọn. Các định nghĩa sử dụng mục tiêu hiện tại của chúng và các lần chạy sử dụng mục tiêu được ghi nhận tại thời điểm tiếp nhận. |
| `deletePipeline({id})` | Xóa một pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Lưu bền vững một yêu cầu ổn định mà không thực thi nó |
| `startRun({runId, expectedDigest, params?})` | Nhận xử lý yêu cầu đã rà soát một lần, hoặc khôi phục biên nhận hiện có của nó |
| `resumeRun({runId, expectedDigest, params?})` | Tiếp tục điểm kiểm tra đã rà soát, bảo toàn công việc đã hoàn thành và chặn các tác động không chắc chắn |
| `reconcileRun({runId})` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối chạy mới, giữ nguyên trạng thái hội tụ mục tiêu hoặc kết quả chưa xác định |
| `executePipeline({runId, id, expectedRevision, params?})` | Chuẩn bị và khởi chạy thông qua cùng một hợp đồng run-ID ổn định |
| `cancelRun({runId})` | Yêu cầu hủy và chờ tiến trình thực thi thuộc sở hữu kết thúc |
| `getRunStatus({runId})` | Một lần chạy với đầu ra và thông tin chẩn đoán giới hạn theo từng bước |
| `listRuns({pipelineId?, limit?})` | Tóm tắt lịch sử có giới hạn; loại trừ đầu ra của từng bước và tham số |
| `inspectPhysicalRestore({project, stack, ...})` | Kiểm tra một đợt diễn tập khôi phục PostgreSQL vật lý và bằng chứng đã ghi nhận của nó |

Xem [Tự động hóa Xec](./automation.md) để biết giới hạn thực thi, rà soát revision, hủy bỏ và khôi phục lỗi. Một bước `kind: "release"` mang theo một `PipelineReleaseTarget`: project đã đăng ký, stack, app, danh tính artifact tạo ra và điểm vào đã biên dịch tương đối với gói. Chủ sở hữu thường trú đã xác minh cung cấp tệp thực thi. Các bản ghi `PipelineReleaseExecution` theo từng lần thử giữ riêng bằng chứng cài đặt và chủ sở hữu quan sát được khỏi định nghĩa đã lưu. Xem [các bước release được ghim](./automation.md#execute-a-pinned-release). Một tiến trình con không phải là sandbox cho mã agent không đáng tin cậy.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` chỉ dành cho quản trị viên: phương thức này thu thập các khai báo bootstrap trong các tiến trình con có giới hạn và lưu trữ bền vững snapshot thành công gần nhất. Nó trả về `refreshed` và `failures` theo từng ứng dụng, đồng thời giữ lại metadata trước đó nếu xảy ra lỗi. Các phương thức phía viewer như `getTopology` và `getTopologyWorkspace` báo cáo nguồn khai báo, thời điểm thu thập và các cảnh báo độ bao phủ mà không import mã bootstrap. Xem [mức độ bao phủ khai báo](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` là một thao tác viewer tường minh. Nó so sánh mã băm và số byte của các gói lưu trữ được giữ lại với danh mục phát hành, báo cáo các điểm đầu vào đã cài đặt bị chỉnh sửa cùng metadata build của framework, và không bao giờ tạo biên nhận khởi chạy. Phương thức tương ứng trên node là `OmnitronDaemon.inspectInstalledArtifacts({ names })`, chấp nhận các khóa kiểm kê chủ sở hữu chuẩn hóa và cho phép người đọc thông thường cũng như các định danh dịch vụ cụm đã xác thực. Cả hai đều chỉ đọc, có giới hạn tài nguyên và không nằm trong quy trình polling trạng thái. Xem [bằng chứng phát hành](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` là một thao tác viewer. Nó trả về các kiểm tra điều kiện tiên quyết có gắn dấu thời gian, các thay đổi dự kiến và phạm vi chưa được xác minh một cách tường minh mà không cấp phát tài nguyên hay import bootstrap của ứng dụng. Tên cấu hình đã import được phân giải về cùng phạm vi runtime như khi Start; báo cáo vẫn giữ nguyên tên dự án và tên stack công khai. Các luồng đọc đồng thời sẽ dùng chung một lượt kiểm tra đang thực thi. Xem [mức độ sẵn sàng trước khi khởi chạy](./console.md#stacks).

Bộ đăng ký dự án và stack cung cấp các kiểm tra phát hành, thao tác tài khoản, quyền sở hữu hạ tầng và biên nhận vòng đời theo từng node.

| Nhóm phương thức | Các phương thức |
| --------------- | ------- |
| Dự án | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Ứng dụng và cấu trúc liên kết dự án | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Không gian làm việc đích | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Danh mục stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Vòng đời | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Quyền sở hữu hạ tầng | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Cấu hình máy chủ | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Tài khoản stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Dừng và tiếp tục trên máy nhận | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Định tuyến và chuyển giao trên máy nhận | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Phân bổ vị trí | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Chuẩn bị bản phát hành | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Di chuyển dữ liệu và khôi phục | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Triển khai | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
chỉ dành cho quản trị viên. Khi không có `review`, phương thức này xem trước việc tải lại gateway trên cây làm việc cục bộ đối với một thay đổi duy nhất trong `lua/*.lua` giữa hai commit Git 40 ký tự phân biệt, đối chiếu với bản checkout đã gắn và container được giữ lại (`operation: 'reload'` hoặc `'adopt'`). Khi truyền vào mã băm SHA-256 `review` dài 64 ký tự được trả về, hệ thống sẽ áp dụng đúng chuyển đổi đó và ghi nhật ký kiểm toán `project.infrastructure.reload-gateway` mà không lưu đường dẫn cục bộ, nội dung tệp hay quan sát từ worker.

`reviewGatewayPreparation` và `retryPublishedApplications` (cả hai đều chỉ dành cho quản trị viên)
điều phối quá trình khôi phục đã được rà soát sau khi một lượt tải lên gateway trực tiếp bị từ chối.
`reviewGatewayPreparation` xác minh cả hai cây ứng dụng đã cài đặt, bộ chọn trực tiếp, thế hệ đang phục vụ và bằng chứng từ chối dưới một hợp đồng thuê (lease) của máy chủ, trả về `{ gatewayReview }`. Khi truyền `gatewayReview` vào `retryPublishedApplications`, hệ thống thực hiện một lần thử lại chỉ dành cho tệp tĩnh mà không cài đặt lại ứng dụng, không thay đổi bộ chọn hay tải lại gateway.

`updateProject({ name, path })` thay đổi vị trí đã đăng ký trong khi vẫn giữ nguyên tên dự án, lịch sử đăng ký, thiết lập các stack được bật và không gian tên workspace. Tên cơ sở (basename) của thư mục không phải là yêu cầu đổi tên. Hãy dừng các stack đang chạy hoặc đang khởi động trước khi di chuyển dự án sang thư mục phát hành khác. Cấu hình sẽ được nạp lại từ đường dẫn mới ở lần khởi chạy tiếp theo. Đường dẫn bị từ chối sẽ giữ nguyên thông tin đăng ký hiện tại. Hãy sử dụng thư mục phát hành bất biến cho các bản cập nhật; nếu dùng symlink `current` có thể thay đổi, định nghĩa tiến trình và danh tính gói đã cài đặt có thể không khớp nhau.

Vai trò: mọi thao tác đọc (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) đều yêu cầu quyền `viewer`; `startStack`, `stopStack` và `resumeInstalledStack` yêu cầu quyền `operator`; các thao tác CRUD dự án (`addProject`, `updateProject`, `removeProject`) và CRUD stack (`createStack`, `deleteStack`) yêu cầu quyền `admin`. Các thao tác thay đổi mục tiêu (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) cũng yêu cầu quyền `admin`. Chúng lưu trữ ý định đích, chứ không phải cấu hình triển khai thực thi. Xem [hợp đồng không gian làm việc](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` và
`stopStack({ project, stack, review?, keepInfrastructure? })` dùng chung một chế độ boolean nghiêm ngặt. Nếu bỏ trống hoặc truyền `false`, các container của stack sẽ bị gỡ bỏ sau khi ứng dụng dừng; nếu truyền `true`, chúng cùng với quyền sở hữu sẽ được giữ lại. Chuỗi, số và `null` đều không hợp lệ. Chế độ này là một phần của mã băm rà soát, kế hoạch node và giấy phép cụm đã ký; việc chuyển đổi giá trị sẽ làm bản rà soát mất hiệu lực. Một biên nhận giữ lại đã xác nhận sẽ ghi nhận `keepInfrastructure: true`, `keptContainers` và danh sách `removedContainers` rỗng. Trường công khai `stopOperation.keepInfrastructure` giữ nguyên chế độ đã chọn xuyên suốt các lần tải lại trang và backend. Việc giữ lại hạ tầng bảo toàn lựa chọn phát hành nhưng vô hiệu hóa tự động khởi động ứng dụng, tương tự như khi dừng hoàn toàn. Tính năng này không tạo thêm luồng thực thi chỉ dành cho quản trị viên hay cấp quyền thay đổi dữ liệu cho viewer.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Thao tác CRUD cho bí mật được mã hóa.

| Phương thức | Tác dụng |
| ------ | ------ |
| `get({key})` | Giải mã và đọc một bí mật |
| `set({key, value})` | Mã hóa và lưu trữ |
| `delete({key})` | Xóa |
| `list()` | Liệt kê các khóa (ẩn giá trị) |
| `generate({key, bytes?, encoding?})` | Tạo và lưu trữ một bí mật ngẫu nhiên mà không trả về văn bản thuần |
| `copy({from, to})` | Sao chép một bí mật giữa các khóa trong kho lưu trữ mà không làm lộ văn bản thuần |

Luôn bị giới hạn bởi vai trò `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Đồng bộ hóa trạng thái giữa các daemon (giao tiếp giữa các dịch vụ, dùng trong chế độ cụm).

| Phương thức | Tác dụng |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Kéo dữ liệu đồng bộ đang chờ xử lý |
| `issueAlertDrill()` | Đưa một sự cố thử nghiệm có đánh dấu vào hàng đợi trên worker cho controller đã xác thực |
| `inspectAlertDrill(ticket)` | Đọc bằng chứng phía worker cho phiếu (ticket) ban đầu. Cả hai phương thức diễn tập đều yêu cầu `service_role`. |
| `ackDrained({ids})` | Xác nhận những dữ liệu mà bên gọi đã tiếp nhận bền vững |
| `getSyncStatus()` | Trạng thái đồng bộ hiện tại |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Đọc một trang có giới hạn các chỉ số lịch sử được giữ lại; dành cho quản trị viên hoặc định danh dịch vụ |
| `acknowledgeReconciliation({proofs})` | Đối soát bằng chứng được giữ lại với các bằng chứng cơ sở dữ liệu gắn với payload (chỉ dành cho định danh dịch vụ) |

`drainBuffer` và `readUnverifiedMetrics` chấp nhận quản trị viên và các máy đã xác thực. Chỉ `service_role` mới có thể xác nhận một lô dữ liệu đã rút hoặc chốt bằng chứng lịch sử. Quản trị viên kiểm tra và sửa chữa bản ghi thông qua `OmnitronNodes.reconcileNodeMetrics` trên controller. Kiểm tra là hành vi mặc định. Truyền `restore: true` để sửa chữa. Controller gắn kết từng lô dữ liệu với kết nối node đã xác thực của nó. Tất cả các vai trò đọc trên Console và máy đã xác thực đều có thể gọi `getSyncStatus`.

Cơ chế sao chép trong môi trường production sử dụng kết nối mesh đã xác thực của master để kéo các lô `drainBuffer` từ từng slave. Master tiếp nhận một lô trước khi gọi `ackDrained`; các mục đang chờ vẫn sẵn sàng để thử lại cho đến khi được xác nhận. Các mục bị từ chối vẫn ở trạng thái chờ. Các mục bị loại bỏ vĩnh viễn sẽ được ghi nhật ký dưới dạng lỗi và được xác nhận tường minh.

Hãy kiểm tra các mục đang chờ, lần xác nhận gần nhất, khả năng kết nối đến node và nhật ký mesh khi chẩn đoán quá trình sao chép. Một kết quả đọc không khả dụng đồng nghĩa với trạng thái không xác định, chứ không phải hàng đợi trống.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Kiểm kê máy chủ.

| Phương thức | Tác dụng |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | CPU, bộ nhớ, các điểm gắn kết, giao diện mạng ngoài, container và daemon đang chạy của máy chủ. Một lần đọc mới sẽ chờ một lượt thu thập dùng chung khi snapshot lưu trong bộ nhớ đệm đã cũ. |

Ứng dụng web sử dụng phương thức này cho thẻ thông tin máy chủ.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` trả về số liệu thống kê chuyển tiếp cho người đọc được ủy quyền và các nút ngang hàng máy trên master. Các worker sử dụng giao thức `OmnitronSync` đã xác thực để sao chép nhật ký và chỉ số. Một controller sẽ xác nhận dữ liệu đã được ghi nhận bền vững. Xem [bằng chứng sao chép](./cluster.md).

Quản trị viên kiểm tra các bảng bị ảnh hưởng bằng `previewReset({ scope })` và xác nhận bằng `resetHistory({ scope, review })`. Bộ điều khiển ghi biên nhận trong cùng giao dịch. Đọc biên nhận bằng `resetReceipt({ scope, review })`. [`omnitron telemetry reset`](./cli.md#telemetry-reset)

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Các controller, worker và daemon độc lập báo cáo trạng thái tham gia của chúng. Một controller đã đăng ký còn báo cáo thêm hợp đồng thuê (lease) PostgreSQL của nó.

| Phương thức | Tác dụng |
| --- | --- |
| `getClusterState()` | Quyền hạn, lý do, epoch bền vững, độ mới của lease, leader được quan sát và số lượng node ngang hàng |
| `stepDown()` | Tự hạ cấp cục bộ và giải phóng epoch của controller này |
| `isLeader()` | Liệu node này có đang nắm giữ một lease còn mới đã được xác nhận hay không |

Mọi thao tác đọc đều yêu cầu vai trò viewer/operator/admin hoặc định danh dịch vụ mặt phẳng điều khiển. Thao tác hạ cấp yêu cầu quyền quản trị viên. Các phương thức bỏ phiếu ẩn danh và heartbeat trước đây đã bị loại bỏ. Một quan sát về lease không phải là cơ chế rào chắn cho các tác động từ xa; xem [điều phối cụm](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Tiếp nhận và truy vấn dấu vết phân tán.

| Phương thức | Tác dụng |
| ------ | ------ |
| `ingestSpan(span)` | Đẩy một span đơn lẻ |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Lấy một trace |
| `queryTraces(filter)` | Lọc theo dịch vụ / thời lượng / trạng thái / khoảng thời gian |
| `getServiceMap()` | Cấu trúc liên kết lời gọi dịch vụ được suy xuất |

## Tóm tắt vai trò xác thực {#auth-role-recap}

| Vai trò     | Thành viên                         | Khả năng điển hình |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Kiểm tra chỉ đọc |
| `operator`  | `operator`, `admin`                | Vòng đời + mở rộng quy mô |
| `admin`     | Chỉ `admin`                        | Thực thi tùy ý, tự động hóa, SSH, tắt hệ thống, secrets, thay đổi vai trò |
| anonymous   | bất kỳ ai có quyền truy cập socket | `ping` và các endpoint đăng nhập/phiên công khai |

Các phương thức trên cùng một service có thể yêu cầu vai trò khác nhau:
- `OmnitronAuth.signIn` là anonymous;
  `OmnitronAuth.getActiveSessions` yêu cầu bất kỳ caller đã xác thực nào
  (`@Public({ auth: true })`), hoạt động trên danh tính của chính caller đó
  — không giới hạn cho admin.
- `OmnitronProject.listProjects` thuộc vai trò viewer;
  `OmnitronProject.startStack` thuộc vai trò operator; `OmnitronProject.deleteStack`
  thuộc vai trò admin.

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

Cùng đoạn mã đó hoạt động với daemon từ xa bằng cách đổi URL
(`tcp://server:9700`).

### Khai báo bootstrap chỉ nhận request — `defineRequestOnly` {#define-request-only}

Khi một artifact bootstrap đã niêm phong phải tiếp nhận request trên một độ lệch cổng (port offset) đã dịch chuyển
trong khi trì hoãn các tác vụ nền có hiệu ứng phụ cho đến khi được xác minh tường minh,
hãy export định nghĩa của nó bằng `defineRequestOnly(input, spec)` từ
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Hàm này
lọc bỏ các module chỉ chạy nền không có cổng lắng nghe hoặc topology công khai,
áp dụng `spec.portOffset`, và niêm phong các hook vòng đời để trình đọc metadata và
process owner thông thường không thể vô tình khởi động các worker bị trì hoãn.

## Các mẫu thiết kế cần tránh (Anti-patterns) {#anti-patterns}

- **Gọi các phương thức thay đổi trạng thái qua TCP plane công khai mà không có
  RBAC.** Các phương thức cấp operator làm thay đổi trạng thái ứng dụng — chỉ nên mở
  sau cơ chế xác thực phù hợp.
- **Các lời gọi chạy dài trên RPC.** Một số phương thức (deploy, khôi phục
  bản sao lưu) có thể chạy trong nhiều phút — hãy ưu tiên mô hình fire-and-forget
  (bắt đầu chạy; thăm dò trạng thái) thay vì giữ kết nối RPC lâu.
- **Gửi telemetry chưa xác thực tới daemon.** Các worker được quản lý giữ lại các mục sao chép (replication entries) trong outbox của chúng. Hãy giám sát quá trình phân phối thông qua node đã đăng ký và các biên nhận lưu trữ bền vững của nó.
- **Xem `OmnitronSync` như một API công khai.** Đây là cơ chế kết nối nội bộ
  giữa các daemon. Cấu trúc của nó có thể thay đổi giữa các bản phát hành mà không cần
  báo trước.

## Các service phát hành và kiểm toán {#release-and-audit-services}

`OmnitronRelease` cung cấp `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` và
`deployments`. Operator có thể dùng `previewTests` để kiểm tra danh sách test được chọn ở
revision dự án được yêu cầu trước khi bắt đầu build. Quá trình thực thi build và trạng thái artifact tách biệt với lịch sử
triển khai. Xem [Phát hành và xác minh](./releases.md) để biết quy trình làm việc.

`OmnitronAudit` cung cấp `available` và `list`, cả hai đều giới hạn cho quản trị viên.
Hãy kiểm tra tính khả dụng trước khi diễn giải kết quả rỗng là bằng chứng không có
thao tác nào diễn ra. Nhật ký kiểm toán (audit trail) ghi lại ai đã yêu cầu thay đổi
control-plane và kết quả của chúng.

## Quản trị Console và SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Xem [Quyền truy cập Console](./access.md) để biết về giao dịch, kiểm toán và thu hồi quyền.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Xem [Không gian làm việc SSH](./terminal.md) để biết về quyền sở hữu, xác minh host và I/O nhị phân có giới hạn. Cả hai service đều được đăng ký trên master; chúng không phải là API quản lý người dùng của ứng dụng.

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

| Tệp | Service id | Số phương thức | Cổng kiểm soát vai trò |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | danh tính service mesh đã xác thực |

`OmnitronFiles` là API quản trị viên chỉ có trên master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Mỗi lời gọi đều xác thực lại thẩm quyền của con người; các thao tác thay đổi dữ liệu và đọc nội dung đều yêu cầu mục đích kiểm toán (audit intent).

`OmnitronFileNode.invoke` chạy trên mỗi node và chỉ chấp nhận giao thức tệp định kiểu v1 cho các service peer thuộc control-plane đã xác thực. Nó triển khai quyền truy cập hệ điều hành, vùng staging riêng tư và các biên nhận ghi bền vững. Đây không phải là proxy RPC cho trình duyệt hay ứng dụng. Xem [Không gian làm việc tệp](./files.md).


Các thao tác dừng, tiếp tục, định tuyến và bàn giao phía bên nhận trong `OmnitronProject` chỉ chấp nhận thông tin xác thực máy đã xác thực.
`stopStack` và `resumeInstalledStack` điều phối chúng thay mặt cho operator.
Các node xác minh quyền sở hữu và điều kiện tiếp nhận trước khi áp dụng thay đổi. Các biên nhận
bền vững của chúng vẫn khả dụng cho controller sau khi kết nối truyền tải bị gián đoạn.

`OmnitronProject` cũng điều phối các migration PostgreSQL bổ sung đã qua duyệt
thông qua sáu phương thức (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), ủy thác việc cô lập
writer và lưu trữ bền vững kết quả cho service Unix-socket cục bộ độc lập
`OmnitronPreservedDataOwner` của bên nhận (`serveMigrationDataOwner`
từ `@omnitron-dev/omnitron/recovery-review`). Ngoài ra, `OmnitronFlows` còn
cung cấp `markNotificationsRead` (và `inboxFor` trên `notifications`) bên cạnh
`OmnitronAlerts.markNotificationsRead` để đồng bộ biên nhận đã đọc trong hộp thư riêng tư
qua Netron (`daemon.inbox_changed`). Các thao tác thay đổi container trên
`OmnitronInfra` chấp nhận `ManagedContainerTarget` (`expectedContainerId`) để một
hành động cũ không thể tác động lên container đã được tạo lại. Xem
[Migration PostgreSQL bổ sung đã qua duyệt](./migrations.md#reviewed-additive-postgres-migrations).

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — service `OmnitronDaemon` + mô hình xác thực
- [Kiến trúc](./architecture.md) — nơi các service này hoạt động
- [CLI](./cli.md) — hầu hết các lệnh ánh xạ trực tiếp tới một phương thức ở đây
- [Console](./console.md) — ứng dụng web sử dụng chính các service này
