---
sidebar_position: 6
id: "vi/omnitron/services-reference"
slug: "/vi/docs/omnitron/services-reference"
title: "Tham chiếu dịch vụ"
description: "Mọi dịch vụ RPC được daemon cung cấp — tên, phương thức và vai trò."
locale: "vi"
canonicalId: "omnitron/services-reference"
canonicalSha256: "ecea13d294b35ed3"
---

# Tham chiếu dịch vụ {#services-reference}

Tra cứu ID dịch vụ và số lượng phương thức công khai cho [mã nguồn đã lập chỉ mục](../reference/api-index.mdx) bên dưới. Vai trò, giới hạn truyền tải và các module đang bật sẽ quyết định những lời gọi mà client có thể thực hiện. Quản trị viên cục bộ và peer đã ghi danh sử dụng các dịch vụ khác nhau để xem xét quá trình chuyển giao flow. [Xác thực daemon](./daemon.md#auth-flow)

Kiểm tra lại trang này từ thư mục gốc của kho lưu trữ website, thay thế đường dẫn mẫu
bằng bản checkout mã nguồn Omni bạn đã lấy riêng:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Quá trình kiểm tra sẽ đọc từng lớp dịch vụ và các phương thức `@Public` riêng của nó từ daemon cũng như dịch vụ kiểm tra sức khỏe Titan được nhập vào, sau đó đối chiếu với bảng. Xem
[hướng dẫn checkout mã nguồn](../community/contributing.md#work-on-the-documentation).

## Chỉ mục nhanh {#quick-index}

| Tệp | ID dịch vụ (Netron) | Phương thức | Cổng vai trò (thông thường) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | quyền đọc control-plane (trạng thái); quản trị viên Unix cục bộ (địa chỉ điều khiển và công bố Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (quyền hiệu lực) + admin (tài khoản) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (đọc + biên nhận đã đọc của chính mình) + operator (thay đổi trạng thái) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | hỗn hợp (5 allowAnonymous; 2 đã xác thực) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (đọc) + admin (thay đổi trạng thái) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (lịch sử) + operator (triển khai/hoàn tác) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (đăng ký, hủy đăng ký, thống kê) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Quyền đọc cho viewer và thay đổi danh mục tài nguyên cho operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator xem trước đồ thị và gửi đề xuất phòng. Quản trị viên quản lý việc kích hoạt, phân phối và biên nhận đã đọc. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Quản trị viên chuẩn bị, mời, thu hồi, phân phối và kiểm tra biên nhận của controller tiếp nhận. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Danh tính dịch vụ đã ghi danh và xét duyệt chuyển giao cho việc thăm dò và biên nhận của peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Danh mục tài nguyên cho viewer, điều khiển container cho operator, các thao tác máy chủ và gateway bị hạn chế |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer cho truy vấn nhật ký và thống kê, `service_role` cho `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Danh mục tài nguyên cho viewer, thao tác gói cho operator, sửa chữa, diễn tập và chuyển đổi hệ thống cho admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Mỗi thao tác kiểm tra danh tính đã ghi danh, chữ ký hoặc bằng chứng riêng cho nghi thức. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Viewer đọc và xem xét, operator khởi động/dừng, quản trị viên quản lý đăng ký, tải lại gateway cục bộ, các migration PostgreSQL bổ sung đã được xem xét và giao thức bên nhận thông tin xác thực máy |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Danh mục tài nguyên cho viewer, xem trước kiểm thử, nhật ký, dựng bản phát hành và chứng thực cho operator, dọn dẹp và ghi đè cho admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Quản trị viên instance qua Unix socket cục bộ riêng tư. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Thao tác phòng của operator, công cụ theo phạm vi lượt và các adapter kết nối cục bộ. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Quyền đọc control-plane, sửa chữa bị hạn chế và các thao tác diễn tập chỉ dành cho máy |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (đọc); operator/admin (nạp dữ liệu) |

Khả năng tham gia cụm (cluster) được cung cấp trên controller, worker và daemon độc lập:

| Tệp | ID dịch vụ (Netron) | Phương thức | Cổng vai trò |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | quyền đọc đã xác thực và hạ bậc quản trị viên |

Cùng với supervisor lõi:

| Tệp | ID dịch vụ | Phương thức | Cổng vai trò |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | hỗn hợp — xem [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon cung cấp facade số liệu (metrics) được bảo vệ theo vai trò và nhập vào dịch vụ kiểm tra sức khỏe của Titan:

| Tệp | ID dịch vụ | Phương thức | Cổng vai trò |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Quyền đọc viewer/control-plane (bao gồm `getStorageStatus`); `flush` cho operator/control-plane; `cleanup` và `evictApp` cho admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` và `ready` công khai, 5 phương thức chi tiết yêu cầu quyền đọc control-plane |

`OmnitronMetrics` yêu cầu cấp quyền cho mọi phương thức. Sử dụng `omnitron doctor` để kiểm tra xem một daemon cụ thể đang mở những phương thức chẩn đoán nào cho kết nối chưa xác thực. Công cụ sẽ báo cáo bề mặt lộ lọt quan sát được dưới dạng `auth.anonymous-surface`.

## Quy ước đặt tên {#naming-convention}

Hầu hết các ID dịch vụ sử dụng dạng PascalCase `Omnitron<Subsystem>` không có
hậu tố phiên bản. `Health@1.0.0` là ngoại lệ và sẽ không được
đổi tên: ID này là dạng có phiên bản riêng của Netron, được khai báo bởi
`@omnitron-dev/titan-health` cho mọi ứng dụng nhập module này,
nên Omnitron không tự ý thay đổi được. Hãy truy vấn nó kèm theo đầy đủ
hậu tố.

## Danh sách `availableServices` chứa những gì {#what-availableservices-lists}

Khi một lệnh `query_interface` thất bại, daemon sẽ ghi nhật ký các ID mà nó đang có.
Danh sách đó là một **tập cha (superset)** của trang này: các ứng dụng được quản lý đăng ký
dịch vụ riêng của chúng vào cùng một registry của Netron. Một ứng dụng có thể
đăng ký `TransformWorker` song song với các dịch vụ của chính daemon.
Một cái tên xuất hiện trong danh sách đó không phải là bằng chứng về một dịch vụ của daemon, và việc nó vắng mặt
trên trang này cũng không phải là dấu hiệu thiếu sót.

Truy vấn các dịch vụ thông qua cơ chế interface chuẩn của Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI và webapp thực hiện chính xác điều này ở tầng bên dưới. Các client interface có kiểu (typed)
được phát hành từ subpath `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); các dịch vụ khác có thể được truy vấn
không định kiểu thông qua `queryInterface(serviceId)`.

## Tóm tắt từng dịch vụ {#per-service-summary}

Mỗi mục con liệt kê các phương thức bạn có thể gọi trực tiếp. Để xem đầy đủ
tham số và kiểu trả về, hãy tham khảo `src/services/<name>.rpc-service.ts`
và các kiểu trong `src/shared/dto/` mà tệp đó nhập vào.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Các quy tắc cảnh báo + gửi thông báo cho ngưỡng do operator định nghĩa (chỉ số
vượt giá trị, ứng dụng sập N lần, v.v.).

| Phương thức | Tác dụng |
| ------ | ------ |
| `getRules()` | Tất cả quy tắc cảnh báo |
| `createRule(...)` | Định nghĩa một quy tắc mới |
| `updateRule({id, expectedRevision?, ...})` | Cập nhật một phần quy tắc (tùy chọn `expectedRevision` bảo vệ khỏi xung đột chỉnh sửa đồng thời) |
| `deleteRule({id, expectedRevision?})` | Xóa một quy tắc (`AlertRuleTarget` kèm tùy chọn `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Các sự kiện cảnh báo đã kích hoạt |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Đánh dấu đã xác nhận tiếp nhận |
| `getActiveAlerts({limit?, inboxFor?})` | Các cảnh báo đang kích hoạt và chưa được xử lý (truyền `inboxFor` để ánh xạ trạng thái đã đọc theo từng người dùng) |
| `markNotificationsRead({inboxFor, ids})` | Lưu bền vững biên nhận đã đọc hộp thư cảnh báo theo từng người dùng (`viewer`+) |
| `getSummary()` | Số lượng tổng hợp (đang mở / đã xác nhận / đã giải quyết) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Xác thực người dùng, quản lý phiên làm việc, cấp phát JWT.

| Phương thức | Tác dụng |
| ------ | ------ |
| `signIn(credentials)` | Bắt đầu một phiên; trả về JWT + ID phiên |
| `validateToken({token})` | Xác minh JWT; trả về các claim |
| `validateSession({sessionId})` | Xác minh ID phiên |
| `refreshSession({sessionId})` | Gia hạn thời gian hết hạn của phiên |
| `signOut({sessionId})` | Hủy phiên |
| `getActiveSessions()` | Liệt kê các phiên đang hoạt động của chính bên gọi |
| `changePassword({oldPassword, newPassword})` | Tự đổi mật khẩu |

`signIn`, `validateToken`, `validateSession`, `refreshSession` và
`signOut` đều ở chế độ `allowAnonymous` (ID phiên / token chính là
thông tin xác thực). `getActiveSessions` và `changePassword` là
`@Public({ auth: true })` — bất kỳ bên gọi đã xác thực nào cũng gọi được, thao tác trên
danh tính của chính mình (không giới hạn quyền admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Sao lưu, khôi phục và lập lịch cơ sở dữ liệu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Sao lưu một lần cho một cơ sở dữ liệu |
| `createArtifactBackup({project, stack, kind, bucket?})` | Chụp bản sao lưu `storage-objects` (bucket chỉ định rõ) hoặc `tor-keys` của một stack |
| `createAllBackups(...)` | Sao lưu mọi cơ sở dữ liệu đã đăng ký |
| `createFullBackup(...)` | Sao lưu toàn bộ bao gồm cả trạng thái ngoài cơ sở dữ liệu |
| `listBackups({database?})` | Liệt kê các bản sao lưu hiện có |
| `restoreBackup({backupId, operationId?})` | Khôi phục từ một bản sao lưu |
| `deleteBackup({backupId})` | Xóa một tệp sao lưu |
| `setSchedule({database, cron})` | Cấu hình lịch sao lưu định kỳ |
| `getSchedule({database})` | Đọc lịch trình hiện tại |
| `listSchedules()` | Mọi lịch trình đã cấu hình |
| `getBackupStatus()` | Hạn mức truyền dữ liệu cơ sở dữ liệu hiệu lực, kết quả lịch trình, các lần chạy tiếp theo và phạm vi bao phủ stack |
| `removeSchedule({database})` | Xóa một lịch trình |
| `listOperations()` | Các biên nhận sao lưu và khôi phục đang chờ xử lý, bao gồm các bản sao lưu chưa rõ kết quả đã được xem xét |
| `getOperation({id})` | Đọc một biên nhận thao tác được lưu giữ, hoặc `null` nếu không có |
| `cancelOperation({id, revision})` | Yêu cầu hủy đúng phiên bản thao tác đã được xem xét |
| `reconcileOperation({id, revision})` | Kiểm tra bằng chứng thực thi được lưu giữ sau khi mất quyền sở hữu backend; không bao giờ phát lại (replay) tác động |
| `acknowledgeUnknownBackup({id, revision, reason})` | Ghi nhận quyết định của quản trị viên cho phép tạo bản sao lưu mới trong khi vẫn giữ nguyên kết quả chưa rõ và hạn chế khôi phục; có từ phiên bản 0.4.13 |

Được điều khiển bởi các lệnh `omnitron backup`. Các thao tác đọc (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) yêu cầu quyền
`viewer`; mọi thao tác thay đổi trạng thái đều yêu cầu quyền `admin`.

Một ID thao tác xác định duy nhất một lần thử;
việc tái sử dụng ID đó sẽ không thực thi lại quá trình sao lưu hoặc khôi phục. Hãy đọc biên nhận mới nhất
trước khi hủy hoặc đối soát: nếu số phiên bản (revision) đã thay đổi thì yêu cầu sẽ bị từ chối. Việc hủy
có thể trả về `cancelling` hoặc `unknown` khi việc hoàn tất chưa được xác nhận, và sẽ không
hoàn tác các thao tác ghi cơ sở dữ liệu đã được áp dụng bởi quá trình khôi phục. Quá trình đối soát chỉ quan sát
tài nguyên thực thi đã ghi nhận; nó không thể suy đoán thành công chỉ vì tiến trình không còn tồn tại hoặc
phát lại một thao tác chưa được xác nhận. Việc xem xét quản trị sẽ ghi lại chủ thể đã xác thực
và đúng số phiên bản; nó không chứng nhận tính hợp lệ của tệp lưu trữ hay dừng bộ thực thi. Xem
[xem xét bản sao lưu chưa rõ kết quả](./cli.md#backup-unknown-review) để biết cơ chế xét duyệt trực tuyến/ngoại tuyến
và yêu cầu về runtime tương thích.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Truy cập tương thích tới các bản ghi thao tác theo từng ứng dụng cũ.

| Phương thức | Tác dụng |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Từ chối: hãy sử dụng quy trình triển khai release/stack |
| `rollback({app, deployedBy?})` | Từ chối trước khi thực hiện bất kỳ thay đổi nào; hãy chọn bản phát hành trước đó thông qua quy trình stack |
| `getHistory({app?, limit?})` | Các bản ghi thao tác cũ được giữ lại; các nhãn không phải là bằng chứng artifact |
| `listDeployableApps()` | Danh sách rỗng: không có trình thực thi artifact theo từng ứng dụng nào được cài đặt |

Các nhãn chiến lược lịch sử được giữ lại như các yêu cầu đã ghi nhận, không phải bằng chứng của một đợt triển khai đã được thực hiện.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Khám phá các mục tiêu do Omnitron quản lý trên Docker và SSH.

| Phương thức | Tác dụng |
| ------ | ------ |
| `discoverContainers()` | Quét Docker cục bộ |
| `discoverNodes({hosts})` | Quét SSH trên các host được chỉ định |
| `scanAll()` | Quét kết hợp |

Được sử dụng bởi `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus sự kiện liên tiến trình qua Netron. Ứng dụng web đăng ký tại đây để
nhận các cập nhật giao diện trực tiếp.

| Phương thức | Tác dụng |
| ------ | ------ |
| `subscribe({channels, ...})` | Đăng ký một subscriber; trả về `subscriberId` |
| `unsubscribe()` | Hủy đăng ký thuộc sở hữu của kết nối đang gọi |
| `getStats()` | Số lượng subscriber |

Cả ba phương thức đều cho phép viewer. Việc phát hành là nội bộ trong daemon.

Các hằng số kênh có kiểu và payload sự kiện được export từ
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

Các thao tác đội máy (fleet) liên node: đăng ký node, rút tải (drain), thiết lập vai trò.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listNodes()` | Tất cả các node đã đăng ký |
| `getNode({nodeId})` | Kiểm tra một node |
| `getSummary()` | Tổng hợp tình trạng sức khỏe / số lượng |
| `registerNode(registration)` | Thêm một node vào fleet |
| `removeNode({nodeId})` | Xóa node |
| `setRole({nodeId, role})` | Nâng cấp / hạ cấp vai trò của một node |
| `drainNode({nodeId})` | Rút toàn bộ workload khỏi một node |

Các thao tác đọc (`listNodes`, `getNode`, `getSummary`) kiểm soát quyền ở mức `viewer`;
các thao tác thay đổi trạng thái (`registerNode`, `removeNode`, `setRole`, `drainNode`)
ở mức `operator`. Trình lập lịch ghi nhận trạng thái hoạt động cục bộ đối chiếu với đăng ký của chính nó.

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
| `getState()` | Trạng thái hạ tầng đầy đủ (container, biến môi trường, mạng) |
| `listContainers()` | Tất cả các container được quản lý |
| `getConnectionInfo({service})` | Host / cổng / thông tin xác thực đã phân giải cho một dịch vụ logic |
| `getContainerLogs({container, tail?})` | Xem phần cuối nhật ký của một container |
| `startContainer({container, expectedContainerId?})` | Khởi động một container được quản lý (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Dừng một container được quản lý (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Xóa một container được quản lý (`ManagedContainerTarget`) |
| `reviewStack` | Kiểm tra hạ tầng stack hiện có để bảo toàn mà không đối soát nó |
| `provisionStack` / `inspectHostServices` | Đối soát hoặc kiểm tra hạ tầng trên host đang thực thi |
| `observeHostStartup` | Thăm dò các unit host được chọn mà không đọc dòng lệnh, nhật ký hoặc thông tin xác thực |
| `selectGatewayModule` | Xác minh và chọn module Lua đã được rà soát trên một gateway được giữ lại trong trạng thái dừng phía nhận |
| `configureHostIngress` / `getHostIngress` | Cấu hình quyền sở hữu ingress hoặc đọc trạng thái đã cấu hình / quan sát được |
| `checkHostIngress` / `validateHostIngress` | Kiểm tra thay đổi đề xuất và xác thực đầu vào xuất bản |
| `applyHostIngress` / `removeHostIngress` | Xuất bản hoặc gỡ bỏ ingress của một chủ sở hữu kèm kiểm tra thế hệ |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Khôi phục chủ sở hữu hoặc hoàn tác một lần tiếp quản bằng thế hệ kỳ vọng |
| `recoverHostIngress` | Khôi phục một quá trình xuất bản ingress bị gián đoạn |

Viewer có thể đọc danh mục và nhật ký. Việc khởi động, dừng và xóa container
yêu cầu quyền operator hoặc administrator. Thông tin kết nối, cấp phát, kiểm tra
host và chọn gateway chấp nhận operator, administrator và các máy đã xác thực.
Cấu hình ingress, hoàn tác tiếp quản và khôi phục yêu cầu `admin`
hoặc `service_role`. Một thông tin xác thực dịch vụ chỉ cấp các phương thức cho phép nó.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Tích hợp Kubernetes.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Liệt kê các pod |
| `getPod({name, namespace?})` | Một pod |
| `deletePod({name, namespace?})` | Xóa pod |
| `getPodLogs({name, namespace?, tail?})` | Xem phần cuối nhật ký |
| `listDeployments({namespace?})` | Liệt kê các deployment |
| `scaleDeployment({name, replicas, namespace?})` | Điều chỉnh số lượng replica |
| `restartDeployment({name, namespace?})` | Khởi động lại cuốn chiếu |
| `listServices({namespace?})` | Liệt kê các service |
| `execInPod({pod, command, namespace?})` | Chạy lệnh trong pod |

Được điều khiển bởi `omnitron k8s ...`. Mọi phương thức đều yêu cầu quyền `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Truy vấn + truyền phát (streaming) nhật ký.

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc nhật ký |
| `getLogStats()` | Thống kê dung lượng + xoay vòng nhật ký theo từng ứng dụng |
| `getIngestionStats()` | Tổng số đã tiếp nhận / bị loại bỏ và độ sâu bộ đệm |
| `streamLogs({app?, level?, search?, tail?, since?})` | `tail` bản ghi gần nhất, từ cũ nhất trước (mặc định 100) |
| `readLocalLaunchLogs({app, ...})` | Đọc các tệp nhật ký khởi chạy stdout/stderr cục bộ (`service_role`) |

`omnitron logs` gọi `queryLogs` hoặc `streamLogs`. Lưu ý rằng
bộ lọc toàn văn là `search`, không phải `grep`, và `streamLogs` hoạt động theo cơ chế
thăm dò — nó trả về một trang kết thúc tại thời điểm hiện tại chứ không giữ mở một kết nối đăng ký.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Sử dụng `OmnitronNodes` để kiểm tra một máy đã đăng ký, xem lịch sử sức khỏe hoặc quản lý phần mềm của máy đó. Xem [Phân phối và khôi phục Linux](./cluster.md#linux-system-delivery) để biết thứ tự các thao tác.

| Nhóm phương thức | Các phương thức |
| --------------- | ------- |
| Danh mục | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kiểm tra | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Lịch sử | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Khác | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon từ xa | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh và telemetry | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Sửa chữa lịch sử (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Thao tác gói (bundle) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Diễn tập phân phối cảnh báo](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Khôi phục giai đoạn thụ động | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Phân phối và kích hoạt hệ thống | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Nâng cấp | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Triển khai backend được quản lý | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Bao gồm cơ chế thanh thời gian hoạt động (uptime-bar) mà ứng dụng web dùng để vẽ
các thanh khả dụng màu xanh lá/vàng/đỏ.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Tự động hóa Xec và shell, được dùng chung bởi Console, CLI và MCP cục bộ. Từ Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` và các run ID ổn định do phía gọi tạo cùng dùng chung một hợp đồng thực thi bền vững. Tất cả các phương thức đều yêu cầu quyền `admin`; phiên người dùng được xác thực lại tại ranh giới dịch vụ. Các thao tác thay đổi trạng thái phải ghi nhận ý định kiểm toán trước khi có hiệu lực.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createPipeline(definition)` | Định nghĩa một pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Thay thế có điều kiện định nghĩa đã được rà soát, giữ nguyên ID và lịch sử chạy |
| `getPipeline({id})` | Đọc một pipeline, phiên bản sửa đổi và khả năng cập nhật có điều kiện |
| `listPipelines()` | Liệt kê tất cả các định nghĩa đã đăng ký |
| `listWorkspace({project, stack?, limit?})` | Trả về các định nghĩa và tóm tắt lịch sử chạy cho workspace đã chọn. Các định nghĩa sử dụng mục tiêu hiện tại của chúng và các lần chạy sử dụng mục tiêu được ghi nhận tại thời điểm tiếp nhận. |
| `deletePipeline({id})` | Xóa một pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Lưu trữ bền vững một yêu cầu ổn định mà không thực thi nó |
| `startRun({runId, expectedDigest, params?})` | Nhận thực thi yêu cầu đã rà soát một lần, hoặc khôi phục biên nhận hiện có của nó |
| `resumeRun({runId, expectedDigest, params?})` | Tiếp tục từ điểm kiểm tra đã rà soát, bảo toàn phần công việc đã hoàn thành và chặn các tác động không chắc chắn |
| `reconcileRun({runId})` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối chạy, giữ lại trạng thái hội tụ mục tiêu hoặc kết quả chưa xác định |
| `executePipeline({runId, id, expectedRevision, params?})` | Chuẩn bị và bắt đầu thông qua cùng hợp đồng run-ID ổn định |
| `cancelRun({runId})` | Yêu cầu hủy và chờ tiến trình thực thi đang sở hữu kết thúc |
| `getRunStatus({runId})` | Một lần chạy kèm đầu ra theo từng bước và thông tin chẩn đoán có giới hạn dung lượng |
| `listRuns({pipelineId?, limit?})` | Tóm tắt lịch sử có giới hạn; loại trừ đầu ra của các bước và tham số |
| `inspectPhysicalRestore({project, stack, ...})` | Kiểm tra một đợt diễn tập khôi phục PostgreSQL vật lý và bằng chứng đã ghi nhận của nó |

Xem [Tự động hóa Xec](./automation.md) để biết các giới hạn thực thi, rà soát phiên bản sửa đổi, hủy bỏ và khôi phục lỗi. Một bước `kind: "release"` mang theo một `PipelineReleaseTarget`: dự án đã đăng ký, stack, ứng dụng, danh tính artifact nguồn tạo và điểm vào đã biên dịch tương đối với gói. Chủ sở hữu thường trú đã xác minh cung cấp tệp thực thi. Các bản ghi `PipelineReleaseExecution` theo từng lần thử giữ bằng chứng cài đặt và chủ sở hữu quan sát được tách biệt khỏi định nghĩa đã lưu. Xem [các bước phát hành được ghim](./automation.md#execute-a-pinned-release). Một tiến trình con không phải là sandbox cho mã agent chưa được tin cậy.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` chỉ dành cho admin: nó thu thập các khai báo bootstrap trong các tiến trình con có giới hạn và lưu trữ bản chụp thành công gần nhất. Nó trả về `refreshed` và `failures` theo từng ứng dụng, đồng thời giữ lại siêu dữ liệu trước đó nếu thất bại. Các phương thức dành cho viewer là `getTopology` và `getTopologyWorkspace` báo cáo nguồn khai báo, thời gian thu thập và cảnh báo độ bao phủ mà không cần import mã bootstrap. Xem [độ bao phủ khai báo](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` là một thao tác tường minh dành cho viewer. Nó so sánh các mã băm và số byte của tệp lưu trữ được giữ lại với danh mục phát hành, báo cáo các điểm đầu vào đã cài đặt bị chỉnh sửa cùng siêu dữ liệu bản dựng framework, và không bao giờ tạo biên nhận khởi chạy. Phía node tương ứng của nó, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, chấp nhận các khóa kiểm kê owner chuẩn và cho phép người đọc là con người cùng các danh tính dịch vụ cluster đã xác thực. Cả hai đều chỉ đọc, có giới hạn và không nằm trong quá trình thăm dò trạng thái. Xem [bằng chứng phát hành](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` là một thao tác dành cho viewer. Nó trả về các bước kiểm tra điều kiện tiên quyết có gắn dấu thời gian, các thay đổi dự kiến và độ bao phủ chưa được xác minh một cách tường minh mà không cần cấp phát tài nguyên hay import các bootstrap của ứng dụng. Các tên cấu hình đã import phân giải về cùng phạm vi runtime như Start; báo cáo giữ nguyên tên project và stack công khai. Các luồng đọc đồng thời chia sẻ chung một phiên kiểm tra đang chạy. Xem [mức độ sẵn sàng trước khi khởi động](./console.md#stacks).

Sổ đăng ký project và stack cung cấp các kiểm tra phát hành, thao tác tài khoản, quyền sở hữu hạ tầng và biên nhận vòng đời theo từng node.

| Danh mục phương thức | Các phương thức |
| -------------------- | --------------- |
| Dự án | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Ứng dụng dự án và topology | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Không gian làm việc mục tiêu | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Kiểm kê stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Vòng đời | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Quyền sở hữu hạ tầng | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Cấu hình host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Tài khoản stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Dừng và tiếp tục trên máy nhận | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Định tuyến và bàn giao trên máy nhận | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Phân bổ vị trí | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Chuẩn bị bản phát hành | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Di chuyển dữ liệu và khôi phục | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Triển khai | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` chỉ dành cho admin. Khi không có `review`, nó xem trước quá trình tải lại gateway trên cây làm việc cục bộ cho một thay đổi `lua/*.lua` duy nhất giữa hai Git commit 40 ký tự khác nhau trên bản checkout được gắn kết và container được giữ lại (`operation: 'reload'` hoặc `'adopt'`). Truyền `retainedStop` (UUID v4 viết thường của thao tác dừng `--keep-infrastructure` đã hoàn tất hiện tại trên một stack cục bộ đang tắt) sẽ xem xét một gateway của bản checkout nguội mà không khởi chạy ứng dụng (`savedStart: null`, `launch: 'separate-review-required'`). Truyền mã tóm tắt SHA-256 64 ký tự `review` được trả về sẽ áp dụng chính xác chuyển đổi đó và ghi nhật ký kiểm toán `project.infrastructure.reload-gateway` (bao gồm `retainedStop` khi có) mà không ghi lại đường dẫn cục bộ, nội dung tệp hay quan sát từ worker.

`reviewGatewayPreparation` và `retryPublishedApplications` (cả hai đều chỉ dành cho admin) điều phối quá trình khôi phục đã được rà soát sau khi một lần tải lên gateway trực tiếp bị từ chối. `reviewGatewayPreparation` xác minh cả hai cây ứng dụng đã cài đặt, bộ chọn trực tiếp, thế hệ đang phục vụ và bằng chứng từ chối dưới khóa thuê host, trả về `{ gatewayReview }`. Truyền `gatewayReview` vào `retryPublishedApplications` sẽ thực hiện một lần thử lại chỉ dành cho phần tĩnh duy nhất mà không cài đặt lại ứng dụng, không thay đổi bộ chọn hay tải lại gateway.

`updateProject({ name, path })` thay đổi vị trí đã đăng ký trong khi vẫn giữ nguyên tên project, lịch sử đăng ký, cài đặt các stack đang bật và không gian tên workspace. Tên thư mục cuối cùng không phải là yêu cầu đổi tên. Hãy dừng các stack đang chạy hoặc đang khởi động trước khi di chuyển một project sang thư mục phát hành khác. Cấu hình được tải lại từ đường dẫn mới ở lần khởi động tiếp theo. Một đường dẫn bị từ chối sẽ giữ nguyên đăng ký không đổi. Hãy sử dụng thư mục phát hành bất biến cho các bản cập nhật; nếu không, một liên kết tượng trưng `current` có thể thay đổi sẽ khiến định nghĩa tiến trình và danh tính gói đã cài đặt không khớp nhau.

Vai trò: tất cả các thao tác đọc (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) yêu cầu quyền `viewer`; `startStack`, `stopStack` và `resumeInstalledStack` yêu cầu `operator`; các thao tác CRUD của project (`addProject`, `updateProject`, `removeProject`) và CRUD của stack (`createStack`, `deleteStack`) yêu cầu `admin`. Các thao tác thay đổi mục tiêu (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) cũng yêu cầu `admin`. Chúng lưu trữ ý định mục tiêu, không phải cấu hình triển khai thực thi được. Xem [hợp đồng không gian làm việc](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` và `stopStack({ project, stack, review?, keepInfrastructure? })` dùng chung một chế độ boolean nghiêm ngặt. Khi bỏ qua hoặc đặt là `false`, các container của stack sẽ bị xóa sau khi ứng dụng dừng; khi đặt là `true`, chúng cùng quyền sở hữu sẽ được giữ lại. Chuỗi, số và `null` đều không hợp lệ. Chế độ này là một phần của mã tóm tắt rà soát, kế hoạch node và giấy phép cluster đã ký; việc chuyển đổi chế độ sẽ làm mất hiệu lực bản rà soát. Một biên nhận giữ lại đã xác nhận sẽ ghi nhận `keepInfrastructure: true`, `keptContainers` và một danh sách `removedContainers` rỗng. Trường công khai `stopOperation.keepInfrastructure` giữ nguyên chế độ đã chọn xuyên suốt các lần tải lại trang và backend. Việc giữ lại bảo toàn lựa chọn bản phát hành nhưng vô hiệu hóa tự động khởi động ứng dụng, tương tự như dừng hoàn toàn. Nó không thêm đường dẫn thực thi chỉ dành cho quản trị viên hay cấp quyền thay đổi cho viewer.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD bí mật đã mã hóa.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `get({key})` | Giải mã và đọc một bí mật |
| `set({key, value})` | Mã hóa và lưu trữ |
| `delete({key})` | Xóa |
| `list()` | Liệt kê các khóa (ẩn giá trị) |
| `generate({key, bytes?, encoding?})` | Tạo và lưu trữ một bí mật ngẫu nhiên mà không trả về bản rõ |
| `copy({from, to})` | Sao chép một bí mật giữa các khóa vault mà không làm lộ bản rõ |

Luôn yêu cầu vai trò `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Đồng bộ hóa trạng thái giữa các daemon (service-to-service, được sử dụng ở chế độ cluster).

| Phương thức | Tác dụng |
| ----------- | -------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Kéo dữ liệu đồng bộ đang chờ xử lý |
| `issueAlertDrill()` | Đưa một sự cố thử nghiệm được đánh dấu vào hàng đợi trên worker cho controller đã xác thực |
| `inspectAlertDrill(ticket)` | Đọc bằng chứng trên worker cho ticket gốc. Cả hai phương thức diễn tập đều yêu cầu `service_role`. |
| `ackDrained({ids})` | Xác nhận những gì bên gọi đã tiếp nhận bền vững |
| `getSyncStatus()` | Trạng thái đồng bộ hiện tại |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Đọc một trang giới hạn các số liệu lịch sử được giữ lại; yêu cầu quyền admin hoặc danh tính dịch vụ |
| `acknowledgeReconciliation({proofs})` | Đối soát bằng chứng được giữ lại với các bằng chứng cơ sở dữ liệu gắn với payload (chỉ dành cho danh tính dịch vụ) |

`drainBuffer` và `readUnverifiedMetrics` chấp nhận quản trị viên và các máy đã xác thực. Chỉ `service_role` mới có thể xác nhận một lô dữ liệu đã rút hoặc đối soát bằng chứng lịch sử. Quản trị viên kiểm tra và sửa chữa các bản ghi thông qua `OmnitronNodes.reconcileNodeMetrics` trên controller. Kiểm tra là hành vi mặc định. Truyền `restore: true` để sửa chữa. Controller gắn kết mỗi lô dữ liệu với kết nối node đã xác thực của nó. Tất cả các vai trò đọc trên Console và máy đã xác thực đều có thể gọi `getSyncStatus`.

Quá trình nhân bản trên production sử dụng kết nối mesh đã xác thực của master để kéo các lô `drainBuffer` từ từng slave. Master tiếp nhận một lô trước khi gọi `ackDrained`; các mục đang chờ vẫn sẵn sàng để thử lại cho đến khi được xác nhận. Các mục bị từ chối vẫn ở trạng thái chờ. Các mục bị loại bỏ vĩnh viễn được ghi nhật ký dưới dạng lỗi và được xác nhận tường minh.

Hãy kiểm tra các mục đang chờ, lần xác nhận gần nhất, khả năng kết nối tới node và nhật ký mesh khi chẩn đoán quá trình nhân bản. Một kết quả đo không khả dụng đồng nghĩa với chưa xác định, không phải hàng đợi tồn đọng rỗng.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Kiểm kê máy chủ.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `getSnapshot({ fresh? }?)` | CPU, bộ nhớ, các điểm gắn kết, giao diện mạng ngoài, các container và daemon đang chạy trên máy chủ. Một lần đọc mới sẽ chờ một lượt thu thập dùng chung khi bản chụp lưu đệm đã cũ. |

Ứng dụng web sử dụng phương thức này cho thẻ thông tin máy chủ.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Phương thức | Vai trò | Tác động |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Thống kê relay cho các trình đọc được ủy quyền và các peer máy trên master |
| `previewReset({ scope })` | `admin` | Xem trước kích thước bảng bị ảnh hưởng (`TelemetryResetPreview`) và cấp một UUID xem xét dùng một lần có hiệu lực trong 2 phút |
| `resetHistory({ scope, review })` | `admin` | Xác minh bản xem xét đã ràng buộc, cắt bỏ (truncate) các bảng đã chọn và commit biên nhận kiểm toán `telemetry.reset` trong một giao dịch (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Tra cứu `TelemetryResetResult` đã commit (hoặc `null`) sau khi phản hồi xác nhận bị mất |

Các worker sử dụng giao thức `OmnitronSync` đã xác thực để sao chép log và metric; một controller sẽ xác nhận dữ liệu đã được commit (xem [bằng chứng sao chép](./cluster.md)).

Các thao tác đặt lại yêu cầu một controller PostgreSQL đã bật lưu trữ kiểm toán (các worker/slave và daemon chỉ dùng SQLite sẽ từ chối chúng). Mỗi bản xem xét được ràng buộc với `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) và danh tính cơ sở dữ liệu/bảng (`oid` và `pg_relation_filenode`) của bên gọi, hết hạn sau 120 giây và được tiêu thụ trước khi quá trình thực thi cơ sở dữ liệu bắt đầu.

Các DTO dùng chung và runtime type guard được xuất từ `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` và `isTelemetryResetResult`. Xem [`omnitron telemetry reset`](./cli.md#telemetry-reset) và [Đặt lại lịch sử telemetry](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Các controller, worker và daemon độc lập báo cáo sự tham gia của chúng. Một controller đã đăng ký còn báo cáo thêm lease PostgreSQL của nó.

| Phương thức | Tác động |
| --- | --- |
| `getClusterState()` | Quyền hạn, lý do, epoch bền vững, độ mới của lease, leader được quan sát và số lượng peer |
| `stepDown()` | Tự hạ cấp cục bộ và giải phóng epoch của controller này |
| `isLeader()` | Nút này có đang nắm giữ một lease mới đã được xác nhận hay không |

Mọi thao tác đọc đều yêu cầu vai trò viewer/operator/admin hoặc danh tính dịch vụ control-plane. Thao tác hạ cấp (`stepDown`) yêu cầu quyền quản trị viên. Các phương thức bỏ phiếu và heartbeat ẩn danh trước đây đã bị loại bỏ. Một quan sát lease không phải là rào chắn (fence) cho các tác động từ xa; xem [điều phối cụm](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Thu nhận và truy vấn trace phân tán.

| Phương thức | Tác động |
| ------ | ------ |
| `ingestSpan(span)` | Đẩy vào một span đơn lẻ |
| `ingestBatch({spans})` | Đẩy vào nhiều span |
| `getTrace({traceId})` | Lấy một trace |
| `queryTraces(filter)` | Lọc theo service / operation / duration / tags / khoảng thời gian |
| `getServiceMap()` | Cấu trúc liên kết gọi dịch vụ (service-call topology) được suy xuất |

## Tóm tắt vai trò xác thực {#auth-role-recap}

| Vai trò     | Thành viên                         | Khả năng điển hình |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Kiểm tra chỉ đọc |
| `operator`  | `operator`, `admin`                | Vòng đời + mở rộng quy mô |
| `admin`     | chỉ `admin`                        | Thực thi tùy ý, tự động hóa, SSH, tắt hệ thống, secrets, thay đổi vai trò |
| ẩn danh     | bất kỳ ai có quyền truy cập socket | `ping` và các endpoint đăng nhập/phiên công khai |

Các phương thức trên cùng một dịch vụ có thể có yêu cầu vai trò khác nhau:
- `OmnitronAuth.signIn` là ẩn danh;
  `OmnitronAuth.getActiveSessions` yêu cầu bất kỳ bên gọi đã xác thực nào
  (`@Public({ auth: true })`), hoạt động trên danh tính của chính bên gọi
  — không giới hạn ở quyền admin.
- `OmnitronProject.listProjects` yêu cầu vai trò viewer;
  `OmnitronProject.startStack` yêu cầu operator; `OmnitronProject.deleteStack`
  yêu cầu admin.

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

Đoạn mã tương tự cũng hoạt động với một daemon từ xa bằng cách đổi URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` cũng xuất các helper control-plane dùng chung bao gồm `isLostRpcAcknowledgement` (phân biệt mất mát truyền tải không rõ ràng với từ chối RPC đã được xác nhận), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` và `projectStarterOptions`.

### Khai báo bootstrap chỉ xử lý yêu cầu — `defineRequestOnly` {#define-request-only}

Khi một artifact bootstrap đã niêm phong phải tiếp nhận các yêu cầu trên một độ lệch cổng (port offset) đã dịch chuyển trong khi trì hoãn các tác vụ nền có tác dụng phụ cho đến khi được xác minh tường minh, hãy xuất định nghĩa của nó bằng `defineRequestOnly(input, spec)` từ `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Hàm này lọc bỏ các module chỉ chạy nền không có cổng lắng nghe hoặc cấu trúc liên kết lộ ra ngoài, áp dụng `spec.portOffset`, và niêm phong các lifecycle hook để các trình đọc metadata và các chủ sở hữu tiến trình thông thường không thể vô tình khởi chạy các worker đang bị trì hoãn.

## Các mô hình cần tránh {#anti-patterns}

- **Gọi các phương thức thay đổi trạng thái qua TCP plane công khai mà không có RBAC.** Các phương thức cấp operator làm thay đổi trạng thái ứng dụng — chỉ nên mở ra phía sau cơ chế xác thực phù hợp.
- **Các lời gọi chạy dài trên RPC.** Một số phương thức (triển khai, khôi phục bản sao lưu) có thể chạy trong nhiều phút — hãy ưu tiên mô hình fire-and-forget (khởi chạy tiến trình; thăm dò trạng thái) thay vì giữ kết nối RPC quá lâu.
- **Gửi telemetry chưa xác thực tới daemon.** Các worker được quản lý giữ lại các mục sao chép trong outbox của chúng. Hãy giám sát việc phân phối thông qua nút đã đăng ký và các biên nhận lưu trữ bền vững của nó.
- **Coi `OmnitronSync` là một API công khai.** Đây là cơ chế giao tiếp nội bộ giữa daemon với daemon. Cấu trúc của nó có thể thay đổi giữa các bản phát hành mà không cần báo trước.

## Các dịch vụ phát hành và kiểm toán {#release-and-audit-services}

`OmnitronRelease` cung cấp `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` và `deployments`. Người vận hành có thể dùng `previewTests` để kiểm tra danh sách kiểm thử được chọn tại bản sửa đổi dự án được yêu cầu trước khi bắt đầu build. Quá trình thực thi build và trạng thái artifact được tách biệt khỏi lịch sử triển khai. Xem [Phát hành và xác minh](./releases.md) để biết quy trình làm việc.

`OmnitronAudit` cung cấp `available` và `list`, cả hai đều bị giới hạn cho quản trị viên. Hãy kiểm tra tính khả dụng trước khi diễn giải một kết quả rỗng là bằng chứng cho thấy không có thao tác nào đã diễn ra. Nhật ký kiểm toán ghi lại ai đã yêu cầu các thay đổi trên control-plane và kết quả của chúng.

## Quản trị Console và SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Xem [Truy cập Console](./access.md) để biết chi tiết về giao dịch, kiểm toán và thu hồi quyền.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Xem [Không gian làm việc SSH](./terminal.md) để biết về quyền sở hữu, xác minh host và I/O nhị phân có giới hạn. Cả hai dịch vụ đều được đăng ký trên một master; chúng không phải là API quản lý người dùng của ứng dụng.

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


## Các dịch vụ không gian làm việc tệp {#file-workspace-services}

| Tệp | Mã dịch vụ | Phương thức | Cổng vai trò |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | danh tính dịch vụ mesh đã xác thực |

`OmnitronFiles` là API dành cho quản trị viên chỉ chạy trên master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Mỗi lời gọi đều xác thực lại thẩm quyền của con người; các thao tác thay đổi dữ liệu và đọc nội dung đều yêu cầu mục đích kiểm toán (audit intent).

`OmnitronFileNode.invoke` chạy trên mỗi nút và chỉ chấp nhận giao thức tệp định kiểu v1 đối với các peer dịch vụ control-plane đã xác thực. Nó triển khai quyền truy cập hệ điều hành, staging riêng tư và biên nhận ghi bền vững. Đây không phải là một RPC proxy cho trình duyệt hay ứng dụng. Xem [Không gian làm việc tệp](./files.md).


Các thao tác dừng, tiếp tục, định tuyến và bàn giao phía bên nhận trong `OmnitronProject` chỉ chấp nhận thông tin xác thực máy đã được xác thực. `stopStack` và `resumeInstalledStack` điều phối chúng thay mặt cho người vận hành. Các nút xác minh quyền sở hữu và điều kiện tiếp nhận trước khi áp dụng tác động. Các biên nhận bền vững của chúng vẫn khả dụng cho controller sau khi xảy ra gián đoạn truyền tải.

`OmnitronProject` cũng điều phối các quá trình migration PostgreSQL bổ sung đã được xem xét thông qua sáu phương thức (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), ủy quyền việc rào chắn bên ghi (writer fencing) và lưu trữ kết quả bền vững cho dịch vụ Unix-socket cục bộ độc lập `OmnitronPreservedDataOwner` của bên nhận (`serveMigrationDataOwner` từ `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` còn cung cấp thêm `markNotificationsRead` (và `inboxFor` trên `notifications`) bên cạnh `OmnitronAlerts.markNotificationsRead` để đồng bộ các biên nhận đã đọc hộp thư đến riêng tư qua Netron (`daemon.inbox_changed`). Các thao tác thay đổi container trên `OmnitronInfra` chấp nhận `ManagedContainerTarget` (`expectedContainerId`) để một hành động cũ không thể tác động lên một container đã được tạo lại. Xem [Các migration PostgreSQL bổ sung đã được xem xét](./migrations.md#reviewed-additive-postgres-migrations).

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — dịch vụ `OmnitronDaemon` + mô hình xác thực
- [Kiến trúc](./architecture.md) — nơi các dịch vụ này hoạt động
- [CLI](./cli.md) — hầu hết các lệnh đều ánh xạ trực tiếp tới một phương thức tại đây
- [Console](./console.md) — ứng dụng web sử dụng cùng các dịch vụ này
