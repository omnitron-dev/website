---
sidebar_position: 6
id: "vi/omnitron/services-reference"
slug: "/vi/docs/omnitron/services-reference"
title: "Tham chiếu dịch vụ"
description: "Mọi dịch vụ RPC được daemon cung cấp — tên, phương thức, vai trò."
locale: "vi"
canonicalId: "omnitron/services-reference"
canonicalSha256: "36d60db48439cfe0"
---

# Tham chiếu dịch vụ {#services-reference}

Tra cứu id dịch vụ và số lượng phương thức công khai cho [mã nguồn được lập chỉ mục](../reference/api-index.mdx) bên dưới. Vai trò, giới hạn transport và các module được bật quyết định những lời gọi nào mà client có thể thực hiện. Quản trị viên cục bộ và peer đã đăng ký sử dụng các dịch vụ khác nhau để xem xét quá trình chuyển giao flow. [Xác thực daemon](./daemon.md#auth-flow)

Kiểm tra lại trang này từ thư mục gốc của kho lưu trữ website, thay thế đường dẫn mẫu
bằng bản checkout mã nguồn Omni bạn đã lấy riêng:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Bước kiểm tra đọc từng lớp dịch vụ và các phương thức `@Public` riêng của nó từ daemon cũng như dịch vụ kiểm tra sức khỏe Titan được import, sau đó đối chiếu với bảng. Xem
[hướng dẫn checkout mã nguồn](../community/contributing.md#work-on-the-documentation).

## Chỉ mục nhanh {#quick-index}

| Tệp | Id dịch vụ (Netron) | Phương thức | Cổng kiểm soát vai trò (tiêu biểu) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | đọc control-plane (trạng thái); quản trị viên Unix cục bộ (địa chỉ điều khiển và công bố Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (quyền hiệu lực) + admin (tài khoản) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (đọc + xác nhận đã đọc của chính mình) + operator (thay đổi) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | hỗn hợp (5 allowAnonymous; 2 đã xác thực) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (đọc) + admin (thay đổi) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (lịch sử) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, stats) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer đọc, operator quản lý inventory & tạm giữ đặt lịch (`drainNode`/`resumeNode`), admin phát hành ngoại tuyến |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator xem trước đồ thị và gửi đề xuất phòng. Quản trị viên quản lý kích hoạt, phân phối và xác nhận đã đọc. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Quản trị viên chuẩn bị, mời, thu hồi, phân phối và kiểm tra xác nhận đã nhận của controller nhận. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Danh tính dịch vụ đã đăng ký và xét duyệt chuyển giao cho kiểm tra thăm dò và xác nhận đã nhận từ peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Viewer quan sát inventory & lưu trữ, operator điều khiển container, control-plane xét duyệt lưu trữ, các thao tác host và gateway bị hạn chế |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer cho truy vấn log và thống kê, `service_role` cho `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 53 | Viewer xem inventory, operator thao tác bundle, admin sửa chữa, diễn tập, chuyển đổi hệ thống và cập nhật cặp user-manager Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Mỗi thao tác kiểm tra danh tính đã đăng ký, chữ ký hoặc bằng chứng riêng cho nghi thức. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer đọc và xem xét dừng; operator quản lý vòng đời, xem xét khởi động và kiểm tra bản phát hành; quản trị viên quản lý đăng ký, xem xét host/di chuyển/đặt lịch, nạp lại gateway cục bộ, migration bản phát hành đã chuẩn bị, migration PostgreSQL bổ sung đã được xem xét và giao thức nhận thông tin xác thực máy |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer xem inventory, operator xem trước kiểm thử, log, build và chứng thực, admin cắt tỉa và ghi đè |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Quản trị viên instance qua Unix socket cục bộ riêng tư. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator thực hiện thao tác phòng, công cụ theo lượt và các adapter kết nối cục bộ. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Đọc control-plane, sửa chữa bị hạn chế và các thao tác diễn tập chỉ dành cho máy |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (đọc); operator/admin (nạp dữ liệu) |

Khả năng tham gia cụm được cung cấp trên các controller, worker và daemon độc lập:

| Tệp | Id dịch vụ (Netron) | Phương thức | Cổng kiểm soát vai trò |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | các lượt đọc đã xác thực và hạ cấp quyền quản trị viên |

Cùng với supervisor lõi:

| Tệp | Id dịch vụ | Phương thức | Cổng kiểm soát vai trò |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | hỗn hợp — xem [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon cung cấp facade metrics được bảo vệ theo vai trò và import dịch vụ kiểm tra sức khỏe Titan:

| Tệp | Id dịch vụ | Phương thức | Cổng kiểm soát vai trò |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Các lượt đọc của viewer/control-plane (bao gồm `getStorageStatus`); operator/control-plane `flush`; admin `cleanup` và `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` và `ready` công khai, 5 phương thức chi tiết yêu cầu quyền đọc control-plane |

`OmnitronMetrics` yêu cầu phân quyền cho mọi phương thức. Dùng `omnitron doctor` để kiểm tra những phương thức chẩn đoán nào mà một daemon cụ thể đang mở cho kết nối chưa xác thực. Lệnh này báo cáo mức độ lộ diện quan sát được dưới dạng `auth.anonymous-surface`.

## Quy ước đặt tên {#naming-convention}

Hầu hết các id dịch vụ dùng dạng PascalCase `Omnitron<Subsystem>` không có
hậu tố phiên bản. `Health@1.0.0` là ngoại lệ và sẽ không được
đổi tên: id này là dạng có phiên bản riêng của Netron, do
`@omnitron-dev/titan-health` khai báo cho mọi ứng dụng import
module này, nên omnitron không có quyền thay đổi. Hãy truy vấn kèm đầy đủ hậu tố
này.

## Danh sách `availableServices` chứa gì {#what-availableservices-lists}

Khi một lệnh `query_interface` thất bại, daemon sẽ ghi log các id mà nó thực sự có.
Danh sách đó là một **tập cha** của trang này: các ứng dụng được quản lý đăng ký
các dịch vụ riêng của chúng vào cùng một registry Netron. Một ứng dụng có thể
đăng ký `TransformWorker` bên cạnh các dịch vụ của chính daemon.
Một cái tên xuất hiện trong danh sách đó không chứng tỏ đó là dịch vụ của daemon, và việc nó vắng mặt
trên trang này cũng không phải là dấu hiệu thiếu sót.

Truy vấn các dịch vụ thông qua cơ chế interface chuẩn của Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI và ứng dụng web thực hiện chính xác điều này ở tầng bên dưới. Các interface client
đã định kiểu cho các dịch vụ daemon được phát hành từ
`@omnitron-dev/omnitron/dto/services` (bao gồm `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`,
và các interface khác); các dịch vụ IPC nội bộ riêng tư giữa daemon/guardian trên các
Unix socket cục bộ chuyên biệt (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) không được mở trên bus công khai của daemon.

## Tóm tắt theo từng dịch vụ {#per-service-summary}

Mỗi tiểu mục liệt kê các phương thức bạn có thể gọi trực tiếp. Để xem đầy đủ kiểu tham số và giá trị trả về, hãy tham khảo `src/services/<name>.rpc-service.ts` và các kiểu `src/shared/dto/` được tệp đó import.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Quy tắc cảnh báo + gửi thông báo cho các ngưỡng do người vận hành định nghĩa (chỉ số vượt giá trị, ứng dụng gặp sự cố N lần, v.v.).

| Phương thức | Tác dụng |
| ------ | ------ |
| `getRules()` | Tất cả quy tắc cảnh báo |
| `createRule(...)` | Định nghĩa một quy tắc mới |
| `updateRule({id, expectedRevision?, ...})` | Cập nhật một quy tắc (`expectedRevision` tùy chọn giúp bảo vệ trước các chỉnh sửa đồng thời) |
| `deleteRule({id, expectedRevision?})` | Xóa một quy tắc (`AlertRuleTarget` với `expectedRevision` tùy chọn) |
| `getEvents({ruleId?, status?, limit?})` | Các sự kiện cảnh báo đã kích hoạt |
| `acknowledgeAlert({alertId})` | Đánh dấu đã xác nhận (người xác nhận được suy ra từ phiên đã xác thực) |
| `getActiveAlerts({limit?, inboxFor?})` | Các cảnh báo đang kích hoạt, chưa được xử lý (truyền `inboxFor` để chiếu trạng thái đã đọc theo từng người dùng) |
| `markNotificationsRead({inboxFor, ids})` | Lưu biên nhận đã đọc hộp thư cảnh báo theo từng người dùng (`viewer`+) |
| `getSummary()` | Số lượng tổng hợp (đang mở / đã xác nhận / đã xử lý) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Xác thực người dùng, quản lý phiên, cấp phát JWT.

| Phương thức | Tác dụng |
| ------ | ------ |
| `signIn(credentials)` | Bắt đầu một phiên; trả về JWT + id phiên |
| `validateToken({token})` | Xác minh một JWT; trả về các claim |
| `validateSession({sessionId})` | Xác minh một id phiên |
| `refreshSession({sessionId})` | Gia hạn thời hạn phiên |
| `signOut({sessionId})` | Hủy phiên |
| `getActiveSessions()` | Liệt kê các phiên đang hoạt động của chính người gọi |
| `changePassword({oldPassword, newPassword})` | Tự đổi mật khẩu |

`signIn`, `validateToken`, `validateSession`, `refreshSession` và
`signOut` đều là `allowAnonymous` (id phiên / token chính là thông tin
xác thực). `getActiveSessions` và `changePassword` là
`@Public({ auth: true })` — bất kỳ người gọi đã xác thực nào, thao tác
trên danh tính của chính mình (không yêu cầu quyền admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Sao lưu cơ sở dữ liệu, khôi phục, lập lịch.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Sao lưu một lần cho một cơ sở dữ liệu |
| `createArtifactBackup({project, stack, kind, bucket?})` | Thu thập `storage-objects` (bucket chỉ định rõ) hoặc `tor-keys` của một stack |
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
| `listOperations()` | Các biên nhận sao lưu và khôi phục đang chờ xử lý, bao gồm các bản sao lưu không xác định đã được xem xét |
| `getOperation({id})` | Đọc biên nhận thao tác được lưu giữ, hoặc `null` khi không tồn tại |
| `cancelOperation({id, revision})` | Yêu cầu hủy đúng phiên bản thao tác đã xem xét |
| `reconcileOperation({id, revision})` | Kiểm tra bằng chứng thực thi được lưu giữ sau khi backend mất quyền sở hữu; không bao giờ chạy lại hiệu ứng |
| `acknowledgeUnknownBackup({id, revision, reason})` | Ghi nhận quyết định của quản trị viên cho phép thực hiện bản sao lưu mới trong khi vẫn giữ nguyên kết quả không xác định và hạn chế khôi phục; khả dụng từ 0.4.13 |

Được điều khiển bởi các lệnh `omnitron backup`. Các thao tác đọc (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) yêu cầu quyền
`viewer`; mọi thao tác thay đổi dữ liệu đều yêu cầu `admin`.

Một ID thao tác xác định một lần thử;
việc tái sử dụng ID đó không thực thi lại quá trình sao lưu hoặc khôi phục. Hãy đọc biên nhận mới nhất
trước khi hủy hoặc đối soát: phiên bản đã thay đổi sẽ bị từ chối. Thao tác hủy
có thể trả về `cancelling` hoặc `unknown` khi việc hoàn tất chưa được xác nhận, và không
hoàn tác các lượt ghi cơ sở dữ liệu đã được áp dụng bởi quá trình khôi phục. Quá trình đối soát quan sát
tài nguyên thực thi đã ghi nhận; nó không thể suy ra thành công từ một tiến trình bị thiếu hoặc
chạy lại một thao tác chưa được xác nhận. Việc xem xét của quản trị viên ghi lại tác nhân đã xác thực
và đúng phiên bản; nó không chứng nhận tệp lưu trữ hay dừng trình thực thi. Xem
[xem xét bản sao lưu không xác định](./cli.md#backup-unknown-review) để biết quy tắc chấp nhận trực tuyến/ngoại tuyến
và yêu cầu runtime tương thích.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Truy cập tương thích tới các bản ghi thao tác theo từng ứng dụng kiểu cũ.

| Phương thức | Tác dụng |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Từ chối: hãy sử dụng quy trình triển khai release/stack |
| `rollback({app, deployedBy?})` | Từ chối trước khi có bất kỳ thay đổi nào; hãy chọn release trước đó thông qua quy trình stack |
| `getHistory({app?, limit?})` | Các bản ghi thao tác kiểu cũ được lưu giữ; các nhãn không phải là bằng chứng artifact |
| `listDeployableApps()` | Danh sách rỗng: không có trình thực thi artifact theo từng ứng dụng nào được cài đặt |

Các nhãn chiến lược lịch sử được lưu giữ dưới dạng các yêu cầu đã ghi nhận, không phải bằng chứng về một đợt triển khai đã thực hiện.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Khám phá các mục tiêu do Omnitron quản lý trên Docker và SSH.

| Phương thức | Tác dụng |
| ------ | ------ |
| `discoverContainers()` | Quét Docker cục bộ |
| `discoverNodes({hosts})` | Quét SSH các host được chỉ định |
| `scanAll()` | Quét kết hợp |

Được sử dụng bởi `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus sự kiện liên tiến trình qua Netron. Webapp đăng ký tại đây để nhận
cập nhật UI trực tiếp.

| Phương thức | Tác dụng |
| ------ | ------ |
| `subscribe({channels, ...})` | Đăng ký một subscriber; trả về `subscriberId` |
| `unsubscribe()` | Hủy đăng ký thuộc về kết nối đang gọi |
| `getStats()` | Số lượng subscriber |

Cả ba phương thức đều cho phép viewer. Việc phát sự kiện diễn ra nội bộ trong daemon.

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

Các thao tác fleet liên nút: đăng ký nút, rút tải (drain), đặt vai trò.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listNodes()` | Tất cả các nút đã đăng ký |
| `getNode({nodeId})` | Kiểm tra một nút |
| `getSummary()` | Tình trạng / số lượng tổng hợp |
| `registerNode(registration)` | Thêm một nút vào fleet |
| `removeNode({nodeId})` | Gỡ bỏ |
| `setRole({nodeId, role})` | Nâng cấp / hạ cấp vai trò của một nút |
| `drainNode({nodeId})` | Đặt lệnh tạm giữ phân bổ endpoint (`{ success, drainRevision }`); các tiến trình đang chạy vẫn tiếp tục hoạt động |
| `resumeNode({nodeId, drainRevision})` | Gỡ lệnh tạm giữ phân bổ khi nút có heartbeat mới (`<= 30s`) và `drainRevision` khớp (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Gỡ lệnh tạm giữ phân bổ trên một nút ngoại tuyến và đánh dấu nút đó là ngoại tuyến (`admin`) |

Các thao tác đọc (`listNodes`, `getNode`, `getSummary`) yêu cầu quyền `viewer`;
cập nhật danh mục và tạm giữ phân bổ (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
yêu cầu `operator`; `releaseOfflineNode` yêu cầu `admin`. Bộ lập lịch ghi nhận trạng thái hoạt động cục bộ đối với bản đăng ký của chính nó.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Kiểm tra sức khỏe chủ động — chạy các kiểm tra HTTP / TCP / DB theo yêu cầu.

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
| `listContainers({owner?}?)` | Tất cả các container được quản lý (bộ lọc `owner` tùy chọn) |
| `getConnectionInfo({service, project?, stack?})` | Host / cổng / thông tin xác thực đã phân giải cho một dịch vụ logic |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Xem phần cuối log của một container |
| `startContainer({container, expectedContainerId?})` | Khởi động một container được quản lý (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Dừng một container được quản lý (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Gỡ bỏ một container được quản lý (`ManagedContainerTarget`) |
| `reviewStack` | Kiểm tra hạ tầng stack hiện có để bảo toàn mà không đối soát nó |
| `provisionStack` / `inspectHostServices` | Đối soát hoặc kiểm tra hạ tầng trên host đang thực thi |
| `observeHostStartup` | Thăm dò các unit host được chọn mà không đọc dòng lệnh, log hay thông tin xác thực |
| `selectGatewayModule` | Xác minh và chọn mô-đun Lua đã được xem xét trên một gateway được giữ lại dưới điểm dừng của bên nhận |
| `configureHostIngress` / `getHostIngress` | Cấu hình quyền sở hữu ingress hoặc đọc trạng thái đã cấu hình/đã quan sát |
| `checkHostIngress` / `validateHostIngress` | Kiểm tra thay đổi được đề xuất và xác thực đầu vào xuất bản |
| `applyHostIngress` / `removeHostIngress` | Xuất bản hoặc gỡ bỏ ingress của một chủ sở hữu kèm kiểm tra generation |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Khôi phục một chủ sở hữu hoặc hoàn tác một lượt tiếp quản bằng generation dự kiến |
| `recoverHostIngress` | Khôi phục một lần xuất bản ingress bị gián đoạn |
| `observeStorage` / `storageActivity` | Đọc biên dung lượng lưu trữ cục bộ, giới hạn mount (`readyDecline?`) và các lượt đặt chỗ lô lưu trữ đang hoạt động/tạm dừng (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Kiểm tra, đặt chỗ, gửi và tất toán các ticket lô lưu trữ có giới hạn của controller (`CONTROL_PLANE_ROLES`); hỗ trợ `observedSettlement: true`, ràng buộc `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), `settleStorage({ ticket, outcome, snapshot?, recovery? })` mới sau khi ghi, và rút chưa được nhận qua `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` |

Viewer có thể đọc danh mục và log. Việc khởi động, dừng và gỡ bỏ container
yêu cầu quyền operator hoặc quản trị viên. Thông tin kết nối, cấp phát, kiểm tra
host và lựa chọn gateway chấp nhận operator, quản trị viên và các máy đã
xác thực. Cấu hình ingress, hoàn tác tiếp quản và khôi phục yêu cầu `admin`
hoặc `service_role`. Một thông tin xác thực dịch vụ chỉ cấp quyền cho các phương thức cho phép nó.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Tích hợp Kubernetes.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Liệt kê các pod |
| `getPod({name, namespace?})` | Lấy một pod |
| `deletePod({name, namespace?})` | Xóa pod |
| `getPodLogs({name, namespace?, tail?})` | Đọc các dòng log cuối (tail) |
| `listDeployments({namespace?})` | Liệt kê các deployment |
| `scaleDeployment({name, replicas, namespace?})` | Điều chỉnh số lượng bản sao (scale) |
| `restartDeployment({name, namespace?})` | Khởi động lại cuốn chiếu (rolling restart) |
| `listServices({namespace?})` | Liệt kê các service |
| `execInPod({pod, command, namespace?})` | Chạy lệnh bên trong pod |

Được điều khiển bởi `omnitron k8s ...`. Mọi phương thức đều yêu cầu quyền `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Truy vấn và truyền luồng (streaming) log.

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc log |
| `getLogStats()` | Thống kê dung lượng và xoay vòng (rotation) log theo từng ứng dụng |
| `getIngestionStats()` | Tổng số log đã thu nhận / bị loại bỏ và độ sâu bộ đệm |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | `tail` mục log gần nhất, theo thứ tự cũ nhất trước (mặc định 100) |
| `readLocalLaunchLogs({handles, ...})` | Phân trang các hàng trong cơ sở dữ liệu `logs` cục bộ tại nút nhận (`nodeId IS NULL`) cho các handle đã xác nhận và khung thời gian khởi chạy (`service_role`) |

`omnitron logs` gọi `queryLogs` hoặc `streamLogs`. Lưu ý rằng bộ lọc toàn văn là `search`, không phải `grep`, và `streamLogs` hoạt động theo cơ chế thăm dò (poll) — nó trả về một trang kết thúc tại thời điểm hiện tại chứ không duy trì kết nối đăng ký (subscription) mở.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Sử dụng `OmnitronNodes` để kiểm tra máy đã đăng ký, xem lịch sử trạng thái hoạt động (health history) hoặc quản lý phần mềm trên máy đó. Xem [Triển khai và khôi phục Linux](./cluster.md#linux-system-delivery) để biết trình tự thực hiện các thao tác.

| Nhóm phương thức | Các phương thức |
| --------------- | ------- |
| Quản lý danh sách nút (Inventory) | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kiểm tra (Checks) | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Lịch sử | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Khác | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon từ xa | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mạng lưới (Mesh) và đo lường từ xa (Telemetry) | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Sửa chữa dữ liệu lịch sử (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Thao tác gói (Bundle) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Diễn tập gửi cảnh báo](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Khôi phục giai đoạn thụ động | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Phân phối và kích hoạt hệ thống | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Cập nhật cặp user-manager (admin) | `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Nâng cấp | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Triển khai backend được quản lý | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (hiển thị `preflightSelectionRevision` trên `KernelRolloutTarget`) |

Bao gồm cơ chế thanh thời gian hoạt động (uptime-bar) mà ứng dụng web sử dụng để vẽ các thanh trạng thái sẵn sàng màu xanh lá/vàng/đỏ.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Tự động hóa Xec và shell, được dùng chung bởi Console, CLI và MCP cục bộ. Từ Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` cùng các ID lượt chạy (run ID) ổn định do bên gọi tạo đều dùng chung một hợp đồng thực thi bền vững (durable execution contract). Mọi phương thức đều yêu cầu quyền `admin`; phiên làm việc của người dùng được xác thực lại tại ranh giới dịch vụ. Các thao tác thay đổi dữ liệu phải ghi nhận mục đích kiểm toán (audit intent) trước khi có hiệu lực.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createPipeline(definition)` | Định nghĩa một pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Thay thế có điều kiện định nghĩa đã được xem xét, giữ nguyên ID và lịch sử chạy |
| `getPipeline({id, workspace?})` | Đọc một pipeline, phiên bản sửa đổi (revision) và khả năng cập nhật có điều kiện của nó |
| `listPipelines(query?)` | Liệt kê các định nghĩa đã đăng ký (tùy chọn truy vấn phân trang/lọc) |
| `listWorkspace({project, stack?, limit?})` | Trả về các định nghĩa và tóm tắt lịch sử chạy cho workspace đã chọn. Các định nghĩa sử dụng đích (target) hiện tại và các lượt chạy sử dụng đích được ghi nhận tại thời điểm tiếp nhận (admission). |
| `deletePipeline({id})` | Xóa bỏ một pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Lưu trữ bền vững một yêu cầu ổn định mà không thực thi ngay |
| `startRun({runId, expectedDigest, params?})` | Tiếp nhận thực thi yêu cầu đã xem xét đúng một lần, hoặc khôi phục biên nhận (receipt) hiện có của nó |
| `resumeRun({runId, expectedDigest, params?})` | Tiếp tục từ điểm kiểm tra (checkpoint) đã xem xét, bảo toàn phần việc đã hoàn thành và chặn các tác động chưa chắc chắn |
| `reconcileRun({runId})` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối lại, giữ nguyên trạng thái hội tụ đích hoặc kết quả chưa xác định |
| `executePipeline({runId, id, expectedRevision, params?})` | Chuẩn bị và bắt đầu chạy thông qua cùng một hợp đồng run-ID ổn định |
| `cancelRun({runId})` | Yêu cầu hủy và chờ quá trình thực thi thuộc quyền sở hữu kết thúc |
| `getRunStatus({runId})` | Trạng thái của một lượt chạy kèm đầu ra theo từng bước và thông tin chẩn đoán có giới hạn dung lượng |
| `listRuns({pipelineId?, limit?})` | Tóm tắt lịch sử có giới hạn; không bao gồm đầu ra từng bước và tham số |
| `inspectPhysicalRestore({project, stack, ...})` | Kiểm tra một đợt diễn tập khôi phục vật lý PostgreSQL và bằng chứng đã ghi nhận của nó |

Xem [Tự động hóa Xec](./automation.md) để biết giới hạn thực thi, xem xét phiên bản sửa đổi (revision), hủy bỏ và khôi phục lỗi. Một bước `kind: "release"` mang theo `PipelineReleaseTarget`: project đã đăng ký, stack, app, danh tính artifact tạo ra nó và điểm vào đã biên dịch tương đối theo gói (package-relative compiled entry). Chủ sở hữu thường trú (resident owner) đã được xác minh sẽ cung cấp tệp thực thi. Các bản ghi `PipelineReleaseExecution` theo từng lần thử giữ cho bằng chứng cài đặt và chủ sở hữu quan sát được tách biệt với định nghĩa đã lưu. Xem [các bước release được ghim](./automation.md#execute-a-pinned-release). Một tiến trình con không phải là sandbox dành cho mã agent không đáng tin cậy.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` chỉ dành cho quản trị viên (admin): phương thức này thu thập các khai báo bootstrap trong các tiến trình con có giới hạn và lưu lại snapshot thành công gần nhất.
Phương thức trả về `refreshed` và `failures` theo từng ứng dụng, đồng thời giữ nguyên metadata trước đó nếu xảy ra lỗi. Các phương thức dành cho `viewer` là `getTopology` và `getTopologyWorkspace` báo cáo nguồn khai báo, thời điểm thu thập và các cảnh báo về phạm vi bao phủ mà không import mã bootstrap. Xem thêm [phạm vi bao phủ khai báo](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` là một thao tác tường minh dành cho `viewer`. Phương thức này so sánh mã băm và số byte của các bản lưu trữ được giữ lại với danh mục bản phát hành, báo cáo các entry point đã cài đặt bị chỉnh sửa và metadata build của framework, đồng thời không bao giờ tạo biên nhận khởi chạy. Phía node tương ứng, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, chấp nhận các khóa kiểm kê chủ sở hữu chuẩn và cho phép người đọc trực tiếp cũng như các danh tính dịch vụ cụm đã xác thực truy cập. Cả hai đều chỉ đọc, có giới hạn, và không nằm trong chu kỳ polling trạng thái. Xem thêm [bằng chứng bản phát hành](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` là một thao tác dành cho `viewer`. Phương thức này trả về các kiểm tra điều kiện tiên quyết có gắn dấu thời gian, các thay đổi dự kiến và phạm vi chưa được xác minh tường minh mà không cấp phát tài nguyên hay import mã bootstrap của ứng dụng. Các tên cấu hình đã import được phân giải về cùng phạm vi runtime như Start; báo cáo giữ nguyên tên project và stack công khai. Các tác vụ đọc đồng thời sẽ dùng chung một phiên kiểm tra đang chạy. Xem thêm [mức độ sẵn sàng trước khi khởi chạy](./console.md#stacks).

Registry của project và stack cung cấp các kiểm tra bản phát hành, thao tác tài khoản, quyền sở hữu hạ tầng và biên nhận vòng đời theo từng node.

| Nhóm phương thức | Phương thức |
| --------------- | ------- |
| Dự án | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Ứng dụng dự án và topology | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace mục tiêu | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Danh mục stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Vòng đời | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Quyền sở hữu hạ tầng | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Cấu hình host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Tài khoản stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Dừng và tiếp tục trên node đích | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Định tuyến và bàn giao trên node đích | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Bố trí | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Chuẩn bị bản phát hành | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration và khôi phục | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Triển khai | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` và `migrateRelease` (chỉ dành cho admin) xem xét và chạy các migration bản phát hành cục bộ đã chuẩn bị trên các binding PostgreSQL được giữ lại cùng sổ cái theo từng chương trình (bị từ chối bởi `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (chỉ dành cho admin) gắn các bộ đếm lượt thử dùng một lần trên controller cho việc điều phối bản phát hành có thể tiếp tục lại, `checkRelease`/`deployReviewedRelease` chấp nhận `applicationChange` (`{ add }` hoặc `{ returnOf }`) dưới chế độ `infrastructure: 'preserve'`, và `stackMaintenance` hỗ trợ thêm các thao tác bảo trì cặp người dùng đã qua xem xét `'review' | 'hold' | 'verify' | 'release'` với `userHold` (trả về `UserMaintenanceReceipt` và `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
chỉ dành cho admin. Khi không có `review`, phương thức xem trước thao tác tải lại gateway trên working-tree cục bộ
cho một thay đổi `lua/*.lua` duy nhất giữa hai commit Git 40 ký tự phân biệt
trên checkout đã mount và container được giữ lại (`operation: 'reload'` hoặc
`'adopt'`). Việc truyền `retainedStop` (UUID v4 viết thường của lần dừng
`--keep-infrastructure` đã hoàn tất hiện tại trên một stack cục bộ đang tắt) sẽ xem xét một
checkout gateway nguội mà không khởi chạy các ứng dụng (`savedStart: null`,
`launch: 'separate-review-required'`). Việc truyền chuỗi digest `review` SHA-256 64 ký tự
được trả về sẽ áp dụng chính xác quá trình chuyển đổi đó và ghi nhật ký kiểm toán
`project.infrastructure.reload-gateway` (bao gồm `retainedStop` nếu có)
mà không ghi lại đường dẫn cục bộ, nội dung tệp hay quan sát từ worker.

`reviewGatewayPreparation` và `retryPublishedApplications` (cả hai đều chỉ dành cho admin)
điều phối quá trình khôi phục đã qua xem xét sau khi một lượt tải lên gateway trực tiếp bị từ chối.
`reviewGatewayPreparation` xác minh cả hai cây ứng dụng đã cài đặt, bộ chọn trực tiếp,
thế hệ đang phục vụ và bằng chứng từ chối dưới một host lease, trả về
`{ gatewayReview }`. Việc truyền `gatewayReview` vào `retryPublishedApplications`
sẽ thực hiện một lần thử lại chỉ phần tĩnh duy nhất mà không cài đặt lại ứng dụng, không thay đổi
bộ chọn hay tải lại gateway.

`updateProject({ name, path })` thay đổi vị trí đã đăng ký trong khi vẫn giữ nguyên
tên project, lịch sử đăng ký, thiết lập các stack đang bật và namespace của workspace.
Tên thư mục cơ sở không phải là yêu cầu đổi tên. Hãy dừng các stack đang chạy hoặc đang khởi động trước khi
di chuyển một project sang thư mục phát hành khác. Cấu hình sẽ được tải lại từ
đường dẫn mới ở lần khởi chạy tiếp theo. Đường dẫn bị từ chối sẽ giữ nguyên thông tin đăng ký như cũ.
Hãy sử dụng thư mục phát hành bất biến cho các bản cập nhật; nếu không, symlink `current` có thể thay đổi
sẽ khiến định nghĩa tiến trình và danh tính gói đã cài đặt không khớp nhau.

Vai trò: tất cả các thao tác đọc (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) đều yêu cầu quyền
`viewer`; `startStack`, `stopStack` và `resumeInstalledStack` yêu cầu `operator`; CRUD project
(`addProject`, `updateProject`, `removeProject`) và CRUD stack
(`createStack`, `deleteStack`) yêu cầu `admin`. Các thao tác thay đổi mục tiêu (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) cũng yêu cầu `admin`. Chúng lưu trữ ý định mục tiêu,
chứ không phải cấu hình triển khai có thể thực thi. Xem thêm [hợp đồng workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` và
`stopStack({ project, stack, review?, keepInfrastructure? })` dùng chung một chế độ boolean nghiêm ngặt.
Khi bỏ qua hoặc đặt `false`, các container của stack sẽ bị xóa sau khi ứng dụng
dừng; khi đặt `true`, các container và quyền sở hữu của chúng được giữ lại. Chuỗi, số và `null` đều
không hợp lệ. Chế độ này là một phần của digest xem xét, kế hoạch node và giấy phép cụm đã ký;
việc chuyển đổi chế độ sẽ làm mất hiệu lực bản xem xét. Biên nhận giữ lại đã xác nhận sẽ ghi nhận
`keepInfrastructure: true`, `keptContainers` và danh sách `removedContainers` rỗng.
Thuộc tính công khai `stopOperation.keepInfrastructure` mang chế độ đã chọn xuyên suốt các lần tải lại trang
và backend. Việc giữ lại hạ tầng bảo toàn lựa chọn bản phát hành nhưng tắt tính năng tự động
khởi chạy ứng dụng, tương tự như dừng hoàn toàn. Thao tác này không thêm luồng thực thi chỉ dành cho quản trị viên
hay cấp quyền thay đổi dữ liệu cho `viewer`.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD bí mật được mã hóa.

| Phương thức | Tác dụng |
| ------ | ------ |
| `get({key})` | Giải mã và đọc một mục |
| `set({key, value})` | Mã hóa và lưu trữ |
| `delete({key})` | Xóa |
| `list()` | Liệt kê các khóa (ẩn giá trị) |
| `generate({key, bytes?, encoding?})` | Tạo và lưu trữ một chuỗi bí mật ngẫu nhiên mà không trả về bản rõ |
| `copy({from, to})` | Sao chép một bí mật giữa các khóa vault mà không làm lộ bản rõ |

Luôn được bảo vệ bởi vai trò `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Đồng bộ hóa trạng thái liên daemon (service-to-service, dùng trong chế độ cluster).

| Phương thức | Tác dụng |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Kéo dữ liệu đồng bộ đang chờ xử lý |
| `issueAlertDrill()` | Đưa một sự cố kiểm thử có đánh dấu vào hàng đợi trên worker cho controller đã xác thực |
| `inspectAlertDrill(ticket)` | Đọc bằng chứng từ worker cho ticket gốc. Cả hai phương thức diễn tập đều yêu cầu `service_role`. |
| `ackDrained({ids, receipt?})` | Xác nhận những gì bên gọi đã tiếp nhận bền vững |
| `getSyncStatus()` | Trạng thái đồng bộ hiện tại |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Đọc một trang có giới hạn các chỉ số lịch sử được giữ lại; dành cho danh tính admin hoặc service |
| `acknowledgeReconciliation({proofs})` | Đối soát bằng chứng được giữ lại dựa trên các bằng chứng cơ sở dữ liệu gắn với payload (chỉ dành cho danh tính service) |

`drainBuffer` và `readUnverifiedMetrics` chấp nhận quản trị viên và máy đã xác thực. Chỉ `service_role` mới có thể xác nhận một batch đã rút hoặc đối soát bằng chứng lịch sử. Quản trị viên kiểm tra và sửa chữa bản ghi thông qua `OmnitronNodes.reconcileNodeMetrics` trên controller. Kiểm tra là chế độ mặc định. Truyền `restore: true` để sửa chữa. Controller gắn mỗi batch vào kết nối node đã xác thực của nó. Tất cả các vai trò đọc trên Console và máy đã xác thực đều có thể gọi `getSyncStatus`.

Quá trình nhân bản trong môi trường production sử dụng kết nối mesh đã xác thực của master để kéo
các batch `drainBuffer` từ từng slave. Master tiếp nhận batch trước khi gọi
`ackDrained`; các mục đang chờ vẫn sẵn sàng để thử lại cho đến khi được xác nhận.
Các mục bị từ chối vẫn ở trạng thái chờ. Các mục bị loại bỏ vĩnh viễn được ghi log ở mức
lỗi và xác nhận tường minh.

Hãy kiểm tra các mục đang chờ, xác nhận gần nhất, khả năng kết nối tới node và log của mesh khi chẩn đoán quá trình nhân bản.
Một chỉ số không khả dụng có nghĩa là không xác định, không phải hàng đợi tồn đọng rỗng.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Kiểm kê thông tin host.

| Phương thức | Tác dụng |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU, bộ nhớ, các điểm mount, giao diện mạng ngoài, các container của host và daemon đang chạy. Thao tác đọc mới sẽ chờ một lần thu thập dùng chung khi snapshot trong cache đã cũ; truyền `{ fresh: true, section: 'disks' }` để lấy một `DiskSnapshot` gọn nhẹ. |

Ứng dụng web sử dụng phương thức này cho thẻ thông tin host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Phương thức | Vai trò | Tác dụng |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Thống kê chuyển tiếp cho các thực thể đọc được ủy quyền và các peer máy trên master |
| `previewReset({ scope })` | `admin` | Xem trước kích thước các bảng bị ảnh hưởng (`TelemetryResetPreview`) và cấp một UUID rà soát dùng một lần có hiệu lực trong 2 phút |
| `resetHistory({ scope, review })` | `admin` | Xác minh bản rà soát đã ràng buộc, truncate các bảng đã chọn và commit biên nhận kiểm toán `telemetry.reset` trong một transaction (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Tra cứu `TelemetryResetResult` đã commit (hoặc `null`) sau khi mất phản hồi xác nhận |

Các worker sử dụng giao thức `OmnitronSync` đã xác thực để sao chép log và metric; một controller sẽ xác nhận dữ liệu đã được commit (xem [bằng chứng sao chép](./cluster.md)).

Các thao tác đặt lại yêu cầu một PostgreSQL controller có bật lưu trữ kiểm toán (các worker/slave và daemon chỉ dùng SQLite sẽ từ chối các thao tác này). Mỗi bản rà soát được ràng buộc với `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) của người gọi và danh tính cơ sở dữ liệu/bảng (`oid` và `pg_relation_filenode`), hết hạn sau 120 giây và được tiêu thụ trước khi quá trình thực thi cơ sở dữ liệu bắt đầu.

Các DTO dùng chung và runtime type guard được export từ `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` và `isTelemetryResetResult`. Xem [`omnitron telemetry reset`](./cli.md#telemetry-reset) và [Đặt lại lịch sử telemetry](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Các controller, worker và daemon độc lập báo cáo sự tham gia của chúng. Một controller đã đăng ký sẽ báo cáo thêm PostgreSQL lease của mình.

| Phương thức | Tác dụng |
| --- | --- |
| `getClusterState()` | Thẩm quyền, lý do, durable epoch, độ mới của lease, leader quan sát được và số lượng peer |
| `stepDown()` | Tự hạ cấp cục bộ và giải phóng epoch của controller này |
| `isLeader()` | Cho biết node này có đang giữ một lease mới đã được xác nhận hay không |

Tất cả các thao tác đọc đều yêu cầu quyền viewer/operator/admin hoặc danh tính service thuộc control-plane. Thao tác step-down yêu cầu quyền quản trị viên. Các phương thức bỏ phiếu và heartbeat ẩn danh trước đây đã bị loại bỏ. Một quan sát lease không phải là hàng rào bảo vệ cho các tác động từ xa; xem [điều phối cụm](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Tiếp nhận + truy vấn distributed trace.

| Phương thức | Tác dụng |
| ------ | ------ |
| `ingestSpan(span)` | Đẩy một span đơn lẻ |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Lấy một trace |
| `queryTraces(filter)` | Lọc theo service / operation / duration / tags / khoảng thời gian |
| `getServiceMap()` | Cấu trúc liên kết gọi service được suy xuất |

## Tóm tắt vai trò xác thực {#auth-role-recap}

| Vai trò | Thành viên | Khả năng điển hình |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`, `operator`, `admin` | Kiểm tra chỉ đọc |
| `operator` | `operator`, `admin` | Vòng đời + mở rộng quy mô |
| `admin` | chỉ `admin` | Thực thi tùy ý, tự động hóa, SSH, tắt hệ thống, secrets, thay đổi vai trò |
| ẩn danh | bất kỳ ai có quyền truy cập socket | `ping` và các endpoint đăng nhập/phiên công khai |

Các phương thức trên cùng một service có thể khác nhau về vai trò:
- `OmnitronAuth.signIn` là ẩn danh; `OmnitronAuth.getActiveSessions` yêu cầu bất kỳ người gọi đã xác thực nào (`@Public({ auth: true })`), thao tác trên chính danh tính của người gọi — không giới hạn ở admin.
- `OmnitronProject.listProjects` dành cho viewer; `OmnitronProject.startStack` dành cho operator; `OmnitronProject.deleteStack` dành cho admin.

## Truy vấn service từ mã nguồn của bạn {#querying-a-service-from-your-code}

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

Đoạn mã tương tự cũng hoạt động với một daemon từ xa bằng cách thay đổi URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` cũng export các helper dùng chung cho control-plane bao gồm `isLostRpcAcknowledgement` (phân biệt mất kết nối truyền tải mơ hồ với việc từ chối RPC đã xác nhận), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` và `projectStarterOptions`.

### Khai báo bootstrap chỉ nhận request — `defineRequestOnly` {#define-request-only}

Khi một artifact bootstrap đã niêm phong phải tiếp nhận request trên một port offset đã dịch chuyển trong khi trì hoãn các tác vụ nền gây tác dụng phụ cho đến khi được xác minh tường minh, hãy export định nghĩa của nó bằng `defineRequestOnly(input, spec)` từ `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Hàm này lọc bỏ các module chỉ chạy nền không có cổng lắng nghe hoặc topology được phơi bày, áp dụng `spec.portOffset`, và niêm phong các lifecycle hook để các trình đọc metadata và các process owner thông thường không thể vô tình khởi chạy các worker đang bị trì hoãn.

## Các anti-pattern {#anti-patterns}

- **Gọi các phương thức thay đổi trạng thái qua public TCP plane mà không có RBAC.** Các phương thức cấp operator làm thay đổi trạng thái ứng dụng — chỉ mở ra phía sau cơ chế xác thực phù hợp.
- **Các lời gọi chạy dài trên RPC.** Một số phương thức (triển khai, khôi phục bản sao lưu) có thể chạy hàng phút — hãy ưu tiên mô hình fire-and-forget (khởi chạy tác vụ; thăm dò trạng thái) thay vì giữ kết nối RPC lâu.
- **Gửi telemetry chưa xác thực tới daemon.** Các worker được quản lý giữ lại các mục sao chép trong outbox của chúng. Hãy giám sát quá trình truyền tải thông qua node đã đăng ký và các biên nhận lưu trữ bền vững của nó.
- **Coi `OmnitronSync` như một public API.** Đây là cơ chế kết nối nội bộ giữa daemon với daemon. Cấu trúc của nó có thể thay đổi giữa các bản phát hành mà không cần báo trước.

## Các service phát hành và kiểm toán {#release-and-audit-services}

`OmnitronRelease` cung cấp `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` và `deployments`. Các operator có thể sử dụng `previewTests` để kiểm tra danh sách test được chọn tại revision dự án được yêu cầu trước khi bắt đầu build. `prune` (chỉ dành cho admin) chấp nhận phạm vi `project` tùy chọn, bảo vệ các lựa chọn stack đang hoạt động (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, và bằng chứng của worker hoặc consumer) cùng với lịch sử kiểm toán, từ chối `apply: true` kiểu cũ, và yêu cầu digest `review` gồm 64 ký tự hex do bản xem trước trả về trước khi xóa các artifact. Quá trình thực thi build và trạng thái artifact tách biệt với lịch sử triển khai. Xem [Phát hành và xác minh](./releases.md) để biết quy trình làm việc.

`OmnitronAudit` cung cấp `available` và `list`, cả hai đều giới hạn cho quản trị viên. Hãy kiểm tra tính khả dụng trước khi diễn giải một kết quả rỗng là bằng chứng cho thấy không có thao tác nào diễn ra. Nhật ký kiểm toán ghi lại ai đã yêu cầu các thay đổi trên control-plane và kết quả của chúng.

## Quản trị Console và SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Xem [Truy cập Console](./access.md) để biết về transaction, kiểm toán và thu hồi phiên.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Xem [Không gian làm việc SSH](./terminal.md) để biết về quyền sở hữu, xác minh host và I/O nhị phân có giới hạn. Cả hai service đều được đăng ký trên master; chúng không phải là API quản lý người dùng của ứng dụng.

## Các phương thức service daemon bổ sung {#additional-daemon-service-methods}

| Service | Các phương thức công khai |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Các service không gian làm việc tệp {#file-workspace-services}

| Tệp | ID service | Phương thức | Cổng kiểm soát vai trò |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | danh tính service mesh đã xác thực |

`OmnitronFiles` là API quản trị chỉ có trên master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Mỗi lời gọi đều xác thực lại thẩm quyền của con người; các thao tác thay đổi dữ liệu và đọc nội dung đều yêu cầu mục đích kiểm toán.

`OmnitronFileNode.invoke` chạy trên từng node và chỉ chấp nhận giao thức tệp định kiểu v1 cho các service peer thuộc control-plane đã xác thực. Nó triển khai quyền truy cập OS, vùng staging riêng tư và các biên nhận ghi bền vững. Đây không phải là một RPC proxy cho trình duyệt hoặc ứng dụng. Xem [Không gian làm việc tệp](./files.md).


Các thao tác dừng, tiếp tục, định tuyến và bàn giao phía bên nhận trong `OmnitronProject` chỉ chấp nhận thông tin xác thực máy đã được xác thực. `stopStack` và `resumeInstalledStack` điều phối chúng thay mặt cho operator. Các node xác minh quyền sở hữu và quyền tiếp nhận trước khi áp dụng tác động. Các biên nhận bền vững của chúng luôn khả dụng cho controller sau khi kết nối truyền tải bị gián đoạn.

`OmnitronProject` cũng điều phối các bản migration PostgreSQL bổ sung đã qua rà soát thông qua sáu phương thức (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), ủy quyền việc khóa writer và lưu trữ kết quả bền vững cho service `OmnitronPreservedDataOwner` chạy trên Unix-socket cục bộ độc lập của bên nhận (`serveMigrationDataOwner` từ `@omnitron-dev/omnitron/recovery-review`). Ngoài ra, `OmnitronFlows` cung cấp `markNotificationsRead` (và `inboxFor` trên `notifications`) cùng với `OmnitronAlerts.markNotificationsRead` để đồng bộ hóa biên nhận đã đọc của hộp thư đến riêng tư qua Netron (`daemon.inbox_changed`). Các thao tác thay đổi container trên `OmnitronInfra` chấp nhận `ManagedContainerTarget` (`expectedContainerId`) để một hành động cũ không thể tác động lên một container đã được tạo lại. Xem [Các bản migration PostgreSQL bổ sung đã qua rà soát](./migrations.md#reviewed-additive-postgres-migrations).

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — service `OmnitronDaemon` + mô hình xác thực
- [Kiến trúc](./architecture.md) — nơi các service này hoạt động
- [CLI](./cli.md) — hầu hết các lệnh ánh xạ trực tiếp tới một phương thức tại đây
- [Console](./console.md) — ứng dụng web sử dụng các service tương tự
