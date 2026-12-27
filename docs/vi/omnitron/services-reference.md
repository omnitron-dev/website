---
sidebar_position: 6
id: "vi/omnitron/services-reference"
slug: "/vi/docs/omnitron/services-reference"
title: "Tham chiếu dịch vụ"
description: "Mọi dịch vụ RPC được daemon công bố — tên, phương thức, vai trò."
locale: "vi"
canonicalId: "omnitron/services-reference"
canonicalSha256: "9f3f638794cce52e"
---

# Tham chiếu dịch vụ {#services-reference}

Tra cứu id dịch vụ và số lượng phương thức công khai cho [mã nguồn đã lập chỉ mục](../reference/api-index.mdx) bên dưới. Các vai trò, giới hạn truyền tải và các module được bật quyết định những lời gọi mà client có thể thực hiện. Một quản trị viên cục bộ và một peer đã đăng ký sử dụng các dịch vụ khác nhau để xem xét quá trình chuyển giao luồng. [Xác thực daemon](./daemon.md#auth-flow)

Kiểm tra lại trang này từ thư mục gốc của kho lưu trữ website, thay thế đường dẫn mẫu
bằng bản checkout mã nguồn Omni bạn đã lấy riêng:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Lệnh kiểm tra đọc từng lớp dịch vụ và các phương thức `@Public` riêng của nó từ daemon cùng với dịch vụ kiểm tra tình trạng Titan được import, sau đó đối chiếu chúng với bảng. Xem
[hướng dẫn checkout mã nguồn](../community/contributing.md#work-on-the-documentation).

## Chỉ mục nhanh {#quick-index}

| Tệp | Id dịch vụ (Netron) | Phương thức | Cổng kiểm soát vai trò (điển hình) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | đọc mặt phẳng điều khiển (trạng thái); quản trị Unix cục bộ (địa chỉ điều khiển và xuất bản Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (quyền hiệu lực) + admin (tài khoản) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (đọc + xác nhận đã đọc của chính mình) + operator (thay đổi) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | hỗn hợp (5 allowAnonymous; 2 đã xác thực) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (đọc) + admin (thay đổi) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (lịch sử) + operator (triển khai/khôi phục phiên bản trước) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (đăng ký, hủy đăng ký, thống kê) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Viewer đọc và operator thay đổi danh mục tài nguyên |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Các operator xem trước đồ thị và gửi đề xuất phòng. Các quản trị viên quản lý kích hoạt, phân phối và xác nhận đã đọc. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Quản trị viên chuẩn bị, mời, thu hồi, phân phối và kiểm tra xác nhận của controller tiếp nhận. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Danh tính dịch vụ đã đăng ký và chấp nhận chuyển giao cho kiểm tra và xác nhận từ peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Viewer xem danh mục, operator điều khiển container, các thao tác máy chủ và gateway bị hạn chế |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer cho truy vấn nhật ký và thống kê, `service_role` cho `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Viewer xem danh mục, operator thực hiện thao tác gói, admin sửa chữa, diễn tập và chuyển đổi trạng thái hệ thống |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Mỗi thao tác kiểm tra danh tính đã đăng ký, chữ ký hoặc bằng chứng riêng của nghi thức. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Viewer đọc và xem xét, operator khởi động/dừng, quản trị viên quản lý đăng ký, tải lại gateway cục bộ, các bản di chuyển PostgreSQL bổ sung đã được duyệt và giao thức bên nhận thông tin xác thực máy |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer xem danh mục, operator xem trước kiểm thử, nhật ký, bản dựng và chứng thực, admin cắt tỉa và ghi đè |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Quản trị viên thực thể qua Unix socket cục bộ riêng tư. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Thao tác phòng của operator, công cụ theo lượt và các bộ chuyển đổi kết nối cục bộ. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Đọc mặt phẳng điều khiển, sửa chữa hạn chế và các thao tác diễn tập chỉ dành cho máy |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Thống kê chuyển tiếp đã xác thực |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (đọc); operator/admin (thu nạp) |

Việc tham gia cụm được công bố trên các controller, worker và daemon độc lập:

| Tệp | Id dịch vụ (Netron) | Phương thức | Cổng kiểm soát vai trò |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | đọc đã xác thực và nhường quyền của quản trị viên |

Cùng với trình giám sát lõi:

| Tệp | Id dịch vụ | Phương thức | Cổng kiểm soát vai trò |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | hỗn hợp — xem [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon công bố lớp mặt tiền số liệu được bảo vệ theo vai trò và import dịch vụ kiểm tra tình trạng Titan:

| Tệp | Id dịch vụ | Phương thức | Cổng kiểm soát vai trò |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Đọc ở mức viewer/mặt phẳng điều khiển (bao gồm `getStorageStatus`); `flush` ở mức operator/mặt phẳng điều khiển; `cleanup` và `evictApp` ở mức admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` và `ready` công khai, 5 phương thức chi tiết yêu cầu quyền đọc mặt phẳng điều khiển |

`OmnitronMetrics` yêu cầu phân quyền cho mọi phương thức. Sử dụng `omnitron doctor` để kiểm tra những phương thức chẩn đoán nào mà một daemon cụ thể công bố cho kết nối chưa xác thực. Công cụ báo cáo mức độ phơi bày quan sát được dưới tên `auth.anonymous-surface`.

## Quy ước đặt tên {#naming-convention}

Hầu hết id dịch vụ sử dụng dạng PascalCase `Omnitron<Subsystem>` và không có
hậu tố phiên bản. `Health@1.0.0` là ngoại lệ và sẽ không được
đổi tên: id này là dạng có phiên bản riêng của Netron, được khai báo bởi
`@omnitron-dev/titan-health` cho mọi ứng dụng import
module này, nên omnitron không có quyền thay đổi. Hãy truy vấn kèm theo hậu tố này.

## Những gì `availableServices` liệt kê {#what-availableservices-lists}

Khi một lệnh `query_interface` thất bại, daemon sẽ ghi nhật ký các id mà nó đang có.
Danh sách đó là một **tập cha** của trang này: các ứng dụng được quản lý tự đăng ký
dịch vụ riêng của chúng vào cùng sổ đăng ký Netron. Một ứng dụng có thể
đăng ký `TransformWorker` song song với các dịch vụ của chính daemon.
Việc một tên xuất hiện trong danh sách đó không phải là bằng chứng về dịch vụ của daemon, và việc nó vắng mặt
trên trang này cũng không phải là bằng chứng về một thiếu sót.

Truy vấn các dịch vụ thông qua cơ chế giao diện chuẩn của Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI và webapp thực hiện chính xác điều này ở tầng dưới. Các interface client định kiểu sẵn
được phát hành từ subpath `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); các dịch vụ khác có thể được truy vấn
không định kiểu qua `queryInterface(serviceId)`.

## Tóm tắt theo từng dịch vụ {#per-service-summary}

Mỗi mục con liệt kê các phương thức bạn có thể gọi trực tiếp. Để xem đầy đủ
kiểu tham số và kiểu trả về, hãy tham khảo `src/services/<name>.rpc-service.ts`
và các kiểu trong `src/shared/dto/` mà nó import.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Quy tắc cảnh báo + phân phối cho các ngưỡng do operator định nghĩa (chỉ số
vượt ngưỡng, ứng dụng gặp sự cố N lần, v.v.).

| Phương thức | Tác dụng |
| ------ | ------ |
| `getRules()` | Tất cả quy tắc cảnh báo |
| `createRule(...)` | Định nghĩa một quy tắc mới |
| `updateRule({id, expectedRevision?, ...})` | Cập nhật từng phần một quy tắc (tùy chọn `expectedRevision` bảo vệ trước các chỉnh sửa đồng thời) |
| `deleteRule({id, expectedRevision?})` | Xóa một quy tắc (`AlertRuleTarget` kèm tùy chọn `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Các sự kiện cảnh báo đã kích hoạt |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Đánh dấu là đã xác nhận tiếp nhận |
| `getActiveAlerts({limit?, inboxFor?})` | Các cảnh báo đang kích hoạt, chưa được xử lý (truyền `inboxFor` để chiếu trạng thái đã đọc theo từng người dùng) |
| `markNotificationsRead({inboxFor, ids})` | Lưu bền vững xác nhận đã đọc hộp thư cảnh báo theo từng người dùng (`viewer`+) |
| `getSummary()` | Số lượng tổng hợp (đang mở / đã xác nhận tiếp nhận / đã xử lý) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Xác thực người dùng, quản lý phiên, cấp phát JWT.

| Phương thức | Tác dụng |
| ------ | ------ |
| `signIn(credentials)` | Bắt đầu một phiên; trả về JWT + id phiên |
| `validateToken({token})` | Xác minh một JWT; trả về các claim |
| `validateSession({sessionId})` | Xác minh một id phiên |
| `refreshSession({sessionId})` | Gia hạn thời hạn phiên |
| `signOut({sessionId})` | Hủy phiên |
| `getActiveSessions()` | Liệt kê các phiên đang hoạt động của chính bên gọi |
| `changePassword({oldPassword, newPassword})` | Tự đổi mật khẩu |

`signIn`, `validateToken`, `validateSession`, `refreshSession` và
`signOut` đều là `allowAnonymous` (id phiên / token đóng vai trò là
thông tin xác thực). `getActiveSessions` và `changePassword` là
`@Public({ auth: true })` — bất kỳ bên gọi đã xác thực nào, thao tác trên
danh tính của chính mình (không bị giới hạn ở mức admin).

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
| `getBackupStatus()` | Hạn mức truyền tải cơ sở dữ liệu hiệu lực, kết quả lịch trình, các lần chạy tiếp theo và phạm vi bao phủ stack |
| `removeSchedule({database})` | Xóa một lịch trình |
| `listOperations()` | Các biên nhận sao lưu và khôi phục đang chờ xử lý, bao gồm các bản sao lưu không rõ trạng thái đã được xem xét |
| `getOperation({id})` | Đọc một biên nhận thao tác được lưu giữ, hoặc `null` khi không tồn tại |
| `cancelOperation({id, revision})` | Yêu cầu hủy đúng phiên bản thao tác đã được xem xét |
| `reconcileOperation({id, revision})` | Kiểm tra bằng chứng thực thi được lưu giữ sau khi mất quyền sở hữu từ backend; không bao giờ phát lại hiệu ứng |
| `acknowledgeUnknownBackup({id, revision, reason})` | Ghi lại quyết định của quản trị viên cho phép sao lưu mới trong khi vẫn giữ nguyên kết quả không rõ trạng thái và hạn chế khôi phục; khả dụng từ 0.4.13 |

Được điều phối bởi các lệnh `omnitron backup`. Các thao tác đọc (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) kiểm soát quyền ở mức
`viewer`; mọi thao tác thay đổi đều yêu cầu `admin`.

Một operation ID định danh cho một lần thử;
việc tái sử dụng nó không thực thi lại quá trình sao lưu hay khôi phục. Đọc biên nhận mới nhất
trước khi hủy hoặc đối soát: phiên bản đã thay đổi sẽ bị từ chối. Thao tác hủy
có thể trả về `cancelling` hoặc `unknown` trong khi việc hoàn tất chưa được xác nhận, và không
hoàn tác các thao tác ghi cơ sở dữ liệu đã được áp dụng bởi quá trình khôi phục. Quá trình đối soát quan sát
tài nguyên thực thi đã được ghi nhận; nó không thể suy luận thành công từ một tiến trình bị thiếu hoặc
phát lại một thao tác chưa được xác nhận. Việc xem xét quản trị ghi nhận tác nhân đã xác thực
và chính xác phiên bản đó; nó không chứng thực một tệp lưu trữ hay dừng một bộ thực thi. Xem
[xem xét bản sao lưu không rõ trạng thái](./cli.md#backup-unknown-review) để biết điều kiện chấp nhận trực tuyến/ngoại tuyến
và yêu cầu về runtime tương thích.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Truy cập tương thích tới các bản ghi thao tác cũ theo từng ứng dụng.

| Phương thức | Tác dụng |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Từ chối: hãy sử dụng quy trình triển khai bản phát hành/stack |
| `rollback({app, deployedBy?})` | Từ chối trước khi thực hiện bất kỳ thay đổi nào; chọn bản phát hành trước đó thông qua quy trình stack |
| `getHistory({app?, limit?})` | Các bản ghi thao tác cũ được giữ lại; các nhãn không phải là bằng chứng về artifact |
| `listDeployableApps()` | Danh sách rỗng: không có trình thực thi artifact theo từng ứng dụng nào được cài đặt |

Các nhãn chiến lược lịch sử được giữ lại dưới dạng các yêu cầu đã ghi nhận, không phải là bằng chứng cho một đợt triển khai đã được thực thi.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Phát hiện các đích do Omnitron quản lý trên Docker và SSH.

| Phương thức | Tác dụng |
| ------ | ------ |
| `discoverContainers()` | Quét Docker cục bộ |
| `discoverNodes({hosts})` | Quét SSH các máy chủ được chỉ định |
| `scanAll()` | Quét kết hợp |

Được sử dụng bởi `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus sự kiện liên tiến trình qua Netron. Webapp đăng ký tại đây để nhận các bản cập nhật giao diện trực tiếp.

| Phương thức | Tác dụng |
| ------ | ------ |
| `subscribe({channels, ...})` | Đăng ký một subscriber; trả về `subscriberId` |
| `unsubscribe()` | Hủy đăng ký thuộc về kết nối đang gọi |
| `getStats()` | Số lượng subscriber |

Cả ba phương thức đều cho phép viewer truy cập. Việc phát hành sự kiện diễn ra nội bộ trong daemon.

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

Các thao tác fleet trên nhiều node: đăng ký node, rút tải (drain), thiết lập vai trò.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listNodes()` | Tất cả các node đã đăng ký |
| `getNode({nodeId})` | Kiểm tra một node |
| `getSummary()` | Tổng hợp trạng thái sức khỏe / số lượng |
| `registerNode(registration)` | Thêm một node vào fleet |
| `removeNode({nodeId})` | Gỡ bỏ |
| `setRole({nodeId, role})` | Nâng cấp / hạ cấp vai trò của một node |
| `drainNode({nodeId})` | Rút toàn bộ khối lượng công việc khỏi một node |

Các thao tác đọc (`listNodes`, `getNode`, `getSummary`) kiểm tra quyền dựa trên `viewer`;
các thao tác thay đổi trạng thái (`registerNode`, `removeNode`, `setRole`, `drainNode`)
dựa trên `operator`. Bộ lập lịch ghi nhận trạng thái hoạt động cục bộ đối chiếu với bản đăng ký của chính nó.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Kiểm tra sức khỏe chủ động — chạy các phép kiểm tra HTTP / TCP / DB theo yêu cầu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `checkApp({appName, port?})` | Thăm dò một ứng dụng |
| `checkApps()` | Thăm dò mọi ứng dụng |
| `checkInfrastructure()` | Thăm dò Postgres / Redis / v.v. |
| `checkAll()` | Báo cáo sức khỏe toàn nền tảng |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Danh mục hạ tầng đã cấp phát, điều khiển container và ingress do máy chủ sở hữu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `getState()` | Toàn bộ trạng thái hạ tầng (container, biến môi trường, mạng) |
| `listContainers()` | Tất cả các container được quản lý |
| `getConnectionInfo({service})` | Host / port / thông tin xác thực đã phân giải cho một dịch vụ logic |
| `getContainerLogs({container, tail?})` | Xem phần cuối nhật ký của một container |
| `startContainer({container})` | Khởi động một container được quản lý |
| `stopContainer({container})` | Dừng một container được quản lý |
| `removeContainer({container})` | Gỡ bỏ một container được quản lý |
| `reviewStack` | Kiểm tra hạ tầng của một stack hiện có để bảo toàn mà không đối soát lại |
| `provisionStack` / `inspectHostServices` | Đối soát hoặc kiểm tra hạ tầng trên máy chủ đang thực thi |
| `observeHostStartup` | Thăm dò định kỳ các unit được chọn trên máy chủ mà không đọc dòng lệnh, nhật ký hoặc thông tin xác thực |
| `selectGatewayModule` | Xác minh và chọn module Lua đã được rà soát trên một gateway được giữ lại dưới điểm dừng của bên nhận |
| `configureHostIngress` / `getHostIngress` | Cấu hình quyền sở hữu ingress hoặc đọc trạng thái đã cấu hình/đã quan sát |
| `checkHostIngress` / `validateHostIngress` | Kiểm tra thay đổi được đề xuất và xác thực dữ liệu đầu vào khi công bố |
| `applyHostIngress` / `removeHostIngress` | Công bố hoặc gỡ bỏ ingress của một chủ sở hữu kèm kiểm tra thế hệ (generation) |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Khôi phục chủ sở hữu hoặc hoàn tác việc tiếp quản bằng thế hệ kỳ vọng |
| `recoverHostIngress` | Khôi phục quá trình công bố ingress bị gián đoạn |

Viewer có thể đọc danh mục và nhật ký. Khởi động, dừng và gỡ bỏ container
yêu cầu quyền operator hoặc quản trị viên. Thông tin kết nối, cấp phát, kiểm tra máy chủ
và lựa chọn gateway cho phép operator, quản trị viên và các máy đã xác thực.
Cấu hình ingress, hoàn tác tiếp quản và khôi phục yêu cầu `admin`
hoặc `service_role`. Một thông tin xác thực dịch vụ chỉ cấp quyền cho các phương thức cho phép nó.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Tích hợp Kubernetes.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Liệt kê các pod |
| `getPod({name, namespace?})` | Lấy thông tin một pod |
| `deletePod({name, namespace?})` | Xóa pod |
| `getPodLogs({name, namespace?, tail?})` | Xem phần cuối nhật ký |
| `listDeployments({namespace?})` | Liệt kê các deployment |
| `scaleDeployment({name, replicas, namespace?})` | Điều chỉnh số lượng bản sao |
| `restartDeployment({name, namespace?})` | Khởi động lại luân phiên |
| `listServices({namespace?})` | Liệt kê các service |
| `execInPod({pod, command, namespace?})` | Chạy lệnh trong pod |

Được điều khiển bởi `omnitron k8s ...`. Mọi phương thức đều yêu cầu quyền `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Truy vấn và truyền luồng nhật ký.

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc nhật ký |
| `getLogStats()` | Kích thước nhật ký theo từng ứng dụng + thống kê xoay vòng tệp |
| `getIngestionStats()` | Tổng số đã tiếp nhận / bị loại bỏ và độ sâu bộ đệm |
| `streamLogs({app?, level?, search?, tail?, since?})` | `tail` mục gần nhất, theo thứ tự cũ nhất trước (mặc định 100) |

`omnitron logs` gọi `queryLogs` hoặc `streamLogs`. Lưu ý rằng
bộ lọc toàn văn là `search`, không phải `grep`, và `streamLogs` hoạt động theo cơ chế
thăm dò — nó trả về một trang kết thúc tại thời điểm hiện tại chứ không giữ một
kết nối đăng ký mở liên tục.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Sử dụng `OmnitronNodes` để kiểm tra một máy đã đăng ký, xem lịch sử sức khỏe hoặc quản lý phần mềm của máy đó. Xem [Phân phối và khôi phục trên Linux](./cluster.md#linux-system-delivery) để biết thứ tự các thao tác.

| Nhóm phương thức | Các phương thức |
| --------------- | ------- |
| Danh mục | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kiểm tra | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Lịch sử | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Khác | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon từ xa | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh và đo lường từ xa | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Sửa chữa lịch sử (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Thao tác bundle | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Diễn tập gửi cảnh báo](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Khôi phục giai đoạn thụ động | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Phân phối và kích hoạt hệ thống | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Nâng cấp | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Triển khai backend được quản lý | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Bao gồm cơ chế thanh thời gian hoạt động (uptime bar) mà webapp sử dụng để vẽ
các thanh mức độ khả dụng màu xanh lá/vàng/đỏ.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Tự động hóa Xec và shell, được dùng chung bởi Console, CLI và MCP cục bộ. Từ Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` và các run ID ổn định do bên gọi tạo ra dùng chung một hợp đồng thực thi bền vững. Tất cả các phương thức đều yêu cầu quyền `admin`; phiên làm việc của người dùng được xác thực lại tại ranh giới dịch vụ. Các thao tác thay đổi trạng thái phải ghi lại ý định kiểm toán (audit intent) trước khi có hiệu lực.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createPipeline(definition)` | Định nghĩa một pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Thay thế có điều kiện định nghĩa đã được rà soát, giữ nguyên ID và lịch sử chạy của nó |
| `getPipeline({id})` | Đọc một pipeline, số phiên bản (revision) và khả năng cập nhật có điều kiện của nó |
| `listPipelines()` | Liệt kê tất cả các định nghĩa đã đăng ký |
| `listWorkspace({project, stack?, limit?})` | Trả về các định nghĩa và tóm tắt lịch sử chạy cho workspace đã chọn. Các định nghĩa sử dụng đích hiện tại của chúng còn các lượt chạy sử dụng đích được ghi nhận tại thời điểm tiếp nhận. |
| `deletePipeline({id})` | Xóa một pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Lưu bền vững một yêu cầu ổn định mà không thực thi nó |
| `startRun({runId, expectedDigest, params?})` | Nhận xử lý yêu cầu đã được rà soát một lần, hoặc khôi phục biên nhận hiện có của nó |
| `resumeRun({runId, expectedDigest, params?})` | Tiếp tục từ điểm kiểm tra đã được rà soát, bảo toàn công việc đã hoàn thành và chặn các tác động không chắc chắn |
| `reconcileRun({runId})` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối lại, giữ nguyên trạng thái hội tụ của đích hoặc kết quả không xác định |
| `executePipeline({runId, id, expectedRevision, params?})` | Chuẩn bị và bắt đầu thông qua cùng một hợp đồng run-ID ổn định |
| `cancelRun({runId})` | Yêu cầu hủy và chờ quá trình thực thi thuộc quyền sở hữu kết thúc |
| `getRunStatus({runId})` | Một lượt chạy kèm đầu ra theo từng bước có giới hạn và thông tin chẩn đoán |
| `listRuns({pipelineId?, limit?})` | Tóm tắt lịch sử có giới hạn; loại trừ đầu ra của bước và các tham số |

Xem [Tự động hóa Xec](./automation.md) để biết các giới hạn thực thi, rà soát phiên bản, hủy bỏ và khôi phục lỗi. Một bước `kind: "release"` mang theo `PipelineReleaseTarget`: project đã đăng ký, stack, app, danh tính artifact nguồn và entry đã biên dịch tương đối với gói. Chủ sở hữu thường trú đã được xác minh sẽ cung cấp tệp thực thi. Các bản ghi `PipelineReleaseExecution` cho mỗi lần thử giữ tách biệt bằng chứng cài đặt đã quan sát và chủ sở hữu khỏi định nghĩa đã lưu. Xem [các bước bản phát hành được ghim](./automation.md#execute-a-pinned-release). Một tiến trình con không phải là sandbox cho mã agent không đáng tin cậy.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` chỉ dành cho quản trị viên (`admin`): phương thức này thu thập các khai báo bootstrap trong các tiến trình con có giới hạn và lưu trữ snapshot thành công gần nhất. Nó trả về `refreshed` và các `failures` theo từng ứng dụng, đồng thời giữ lại metadata trước đó nếu thất bại. Các thao tác dành cho `viewer` như `getTopology` và `getTopologyWorkspace` báo cáo nguồn khai báo, thời gian thu thập và cảnh báo độ bao phủ mà không import mã bootstrap. Xem [độ bao phủ khai báo](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` là một thao tác tường minh dành cho `viewer`. Nó so sánh hàm băm (hash) và số byte của tệp lưu trữ được giữ lại với danh mục phát hành, báo cáo các entry point đã cài đặt bị sửa đổi cùng metadata bản build của framework, và không bao giờ tạo biên nhận khởi chạy. Phía node tương ứng của nó, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, chấp nhận các khóa kiểm kê chuẩn của owner và cho phép cả người đọc là người dùng lẫn các danh tính dịch vụ cụm đã xác thực. Cả hai đều chỉ đọc, có giới hạn và không nằm trong quá trình thăm dò trạng thái. Xem [bằng chứng phát hành](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` là một thao tác dành cho `viewer`. Nó trả về các bước kiểm tra điều kiện tiên quyết có gắn dấu thời gian, các thay đổi dự kiến và phạm vi chưa được xác minh tường minh mà không cấp phát tài nguyên hay import bootstrap của ứng dụng. Các tên cấu hình đã import phân giải về cùng phạm vi runtime như Start; báo cáo giữ nguyên tên project và stack công khai. Các tác vụ đọc đồng thời sẽ chia sẻ chung một lượt kiểm tra đang chạy. Xem [mức độ sẵn sàng trước khi khởi động](./console.md#stacks).

Sổ đăng ký project và stack cung cấp các kiểm tra phát hành, thao tác tài khoản, quyền sở hữu hạ tầng và biên nhận vòng đời theo từng node.

| Danh mục phương thức | Các phương thức |
| -------------------- | --------------- |
| Dự án | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Ứng dụng và topology dự án | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Không gian làm việc mục tiêu | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Kiểm kê stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Vòng đời | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Quyền sở hữu hạ tầng | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Cấu hình host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Tài khoản stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Dừng và khôi phục phía node nhận | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Định tuyến và bàn giao phía node nhận | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Bố trí | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Chuẩn bị bản phát hành | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Di trú và khôi phục | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Triển khai | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` chỉ dành cho quản trị viên. Khi không có `review`, phương thức này xem trước thao tác tải lại gateway trên cây làm việc cục bộ cho một thay đổi `lua/*.lua` duy nhất giữa hai commit Git 40 ký tự khác nhau, đối chiếu với bản checkout được mount và container được giữ lại (`operation: 'reload'` hoặc `'adopt'`). Việc truyền mã băm `review` SHA-256 64 ký tự được trả về sẽ áp dụng chính xác chuyển đổi đó và ghi nhật ký kiểm toán `project.infrastructure.reload-gateway` mà không ghi lại đường dẫn cục bộ, nội dung tệp hay quan sát từ worker.

`reviewGatewayPreparation` và `retryPublishedApplications` (cả hai đều chỉ dành cho quản trị viên) phối hợp khôi phục có rà soát sau khi một lần tải lên gateway trực tiếp bị từ chối. `reviewGatewayPreparation` xác minh cả hai cây ứng dụng đã cài đặt, selector trực tiếp, thế hệ đang phục vụ và bằng chứng từ chối dưới một host lease, trả về `{ gatewayReview }`. Truyền `gatewayReview` vào `retryPublishedApplications` sẽ thực hiện một lần thử lại chỉ phần tĩnh duy nhất mà không cài đặt lại ứng dụng, không thay đổi selector hay tải lại gateway.

`updateProject({ name, path })` thay đổi vị trí đã đăng ký trong khi vẫn giữ nguyên tên project, lịch sử đăng ký, cài đặt các stack đã bật và namespace không gian làm việc. Tên thư mục gốc (basename) không phải là yêu cầu đổi tên. Hãy dừng các stack đang chạy hoặc đang khởi động trước khi di chuyển một project sang thư mục phát hành khác. Cấu hình được tải lại từ đường dẫn mới ở lần khởi động tiếp theo. Một đường dẫn bị từ chối sẽ giữ nguyên đăng ký không đổi. Hãy sử dụng một thư mục phát hành bất biến cho các bản cập nhật; nếu không, một symlink `current` có thể thay đổi sẽ làm định nghĩa tiến trình và danh tính gói đã cài đặt không khớp nhau.

Vai trò: tất cả các thao tác đọc (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) yêu cầu quyền `viewer`; `startStack`, `stopStack` và `resumeInstalledStack` yêu cầu `operator`; CRUD project (`addProject`, `updateProject`, `removeProject`) và CRUD stack (`createStack`, `deleteStack`) yêu cầu `admin`. Các thao tác thay đổi mục tiêu (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) cũng yêu cầu `admin`. Chúng lưu trữ ý định mục tiêu, không phải cấu hình triển khai có thể thực thi. Xem [hợp đồng không gian làm việc](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` và `stopStack({ project, stack, review?, keepInfrastructure? })` dùng chung một chế độ boolean nghiêm ngặt. Nếu bỏ qua hoặc đặt `false`, các container của stack sẽ bị xóa sau khi ứng dụng dừng; `true` sẽ giữ lại các container đó cùng quyền sở hữu của chúng. Chuỗi, số và `null` đều không hợp lệ. Chế độ này là một phần của mã băm rà soát (review digest), kế hoạch của node và giấy phép cụm đã ký; việc chuyển đổi nó sẽ làm mất hiệu lực bản rà soát. Một biên nhận giữ lại đã xác nhận sẽ ghi nhận `keepInfrastructure: true`, `keptContainers` và danh sách `removedContainers` rỗng. Trường công khai `stopOperation.keepInfrastructure` giữ nguyên chế độ đã chọn qua các lần tải lại trang và backend. Việc giữ lại vẫn bảo toàn lựa chọn bản phát hành nhưng vô hiệu hóa cơ chế tự động khởi động ứng dụng, giống như dừng toàn bộ. Nó không bổ sung đường dẫn thực thi chỉ dành cho quản trị viên hay cấp cho viewer quyền thay đổi trạng thái.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD secret được mã hóa.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `get({key})` | Giải mã và đọc một secret |
| `set({key, value})` | Mã hóa và lưu trữ |
| `delete({key})` | Xóa |
| `list()` | Liệt kê các khóa (ẩn giá trị) |

Luôn yêu cầu vai trò `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Đồng bộ hóa trạng thái giữa các daemon (giao tiếp giữa các dịch vụ, dùng trong chế độ cụm).

| Phương thức | Tác dụng |
| ----------- | -------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Kéo dữ liệu đồng bộ đang chờ xử lý |
| `issueAlertDrill()` | Đưa một sự cố thử nghiệm có đánh dấu vào hàng đợi trên worker cho controller đã xác thực |
| `inspectAlertDrill(ticket)` | Đọc bằng chứng phía worker cho ticket ban đầu. Cả hai phương thức diễn tập đều yêu cầu `service_role`. |
| `ackDrained({ids})` | Xác nhận những dữ liệu mà bên gọi đã tiếp nhận bền vững |
| `getSyncStatus()` | Trạng thái đồng bộ hiện tại |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Đọc một trang giới hạn các số liệu lịch sử được giữ lại; dành cho quản trị viên hoặc danh tính dịch vụ |
| `acknowledgeReconciliation({proofs})` | Đối soát bằng chứng được giữ lại với các bằng chứng cơ sở dữ liệu gắn với payload (chỉ danh tính dịch vụ) |

`drainBuffer` và `readUnverifiedMetrics` chấp nhận quản trị viên và các máy đã xác thực. Chỉ `service_role` mới có thể xác nhận một batch đã rút hoặc đối soát bằng chứng lịch sử. Quản trị viên kiểm tra và sửa chữa các bản ghi thông qua `OmnitronNodes.reconcileNodeMetrics` trên controller. Kiểm tra là hành vi mặc định. Truyền `restore: true` để sửa chữa. Controller gắn từng batch với kết nối node đã xác thực của nó. Tất cả các vai trò đọc trên Console và máy đã xác thực đều có thể gọi `getSyncStatus`.

Quá trình nhân bản trong môi trường production sử dụng kết nối mesh đã xác thực của master để kéo các batch `drainBuffer` từ từng slave. Master tiếp nhận một batch trước khi gọi `ackDrained`; các mục đang chờ xử lý vẫn sẵn sàng để thử lại cho đến khi được xác nhận. Các mục bị từ chối vẫn ở trạng thái chờ xử lý. Các mục bị loại bỏ vĩnh viễn được ghi log ở mức lỗi và được xác nhận tường minh.

Hãy kiểm tra các mục đang chờ xử lý, lần xác nhận gần nhất, khả năng kết nối tới node và log mesh khi chẩn đoán nhân bản. Một kết quả đọc không khả dụng đồng nghĩa với trạng thái không xác định, không phải hàng đợi rỗng.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Kiểm kê máy chủ (host).

| Phương thức | Tác dụng |
| ----------- | -------- |
| `getSnapshot({ fresh? }?)` | CPU, bộ nhớ, các điểm mount, giao diện mạng ngoài, container và daemon đang chạy trên host. Một lượt đọc mới sẽ chờ một lần thu thập dùng chung khi snapshot trong cache đã cũ. |

Ứng dụng web sử dụng phương thức này cho thẻ thông tin host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` trả về thống kê relay cho các bên đọc được ủy quyền và các peer máy trên master. Các worker sử dụng giao thức `OmnitronSync` đã xác thực để nhân bản log và số liệu. Controller xác nhận dữ liệu đã commit. Xem [bằng chứng nhân bản](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Các controller, worker và daemon độc lập báo cáo sự tham gia của chúng. Một controller đã đăng ký tham gia sẽ báo cáo thêm lease PostgreSQL của mình.

| Phương thức | Tác dụng |
| --- | --- |
| `getClusterState()` | Thẩm quyền, lý do, epoch bền vững, độ mới của lease, leader quan sát được và số lượng peer |
| `stepDown()` | Tự hạ cấp cục bộ và giải phóng epoch của controller này |
| `isLeader()` | Cho biết node này có đang nắm giữ một lease mới đã được xác nhận hay không |

Tất cả các thao tác đọc đều yêu cầu vai trò viewer/operator/admin hoặc danh tính dịch vụ control-plane. Việc hạ cấp (step-down) yêu cầu quản trị viên. Các phương thức bỏ phiếu và heartbeat ẩn danh trước đây đã bị loại bỏ. Một quan sát về lease không phải là cơ chế rào chắn (fence) cho các tác động từ xa; xem [điều phối cụm](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Thu thập + truy vấn trace phân tán.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `ingestSpan(span)` | Đẩy một span đơn lẻ |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Lấy một trace |
| `queryTraces(filter)` | Lọc theo service / thời lượng / trạng thái / khoảng thời gian |
| `getServiceMap()` | Topology gọi dịch vụ được suy xuất |

## Tổng hợp vai trò xác thực {#auth-role-recap}

| Vai trò     | Thành viên                         | Khả năng điển hình |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Kiểm tra chỉ đọc |
| `operator`  | `operator`, `admin`                | Vòng đời + mở rộng quy mô (scale) |
| `admin`     | chỉ `admin`                        | Thực thi tùy ý, tự động hóa, SSH, tắt hệ thống, secret, thay đổi vai trò |
| ẩn danh     | bất kỳ ai có quyền truy cập socket | `ping` và các endpoint đăng nhập/phiên công khai |

Các phương thức trên cùng một dịch vụ có thể yêu cầu các vai trò khác nhau:
- `OmnitronAuth.signIn` là ẩn danh; `OmnitronAuth.getActiveSessions` yêu cầu bất kỳ bên gọi nào đã xác thực (`@Public({ auth: true })`), thao tác trên chính danh tính của bên gọi — không giới hạn chỉ cho `admin`.
- `OmnitronProject.listProjects` dành cho `viewer`; `OmnitronProject.startStack` dành cho `operator`; `OmnitronProject.deleteStack` dành cho `admin`.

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

Cùng một đoạn mã này cũng hoạt động với daemon từ xa bằng cách thay đổi URL
(`tcp://server:9700`).

### Khai báo bootstrap chỉ xử lý request — `defineRequestOnly` {#define-request-only}

Khi một artifact bootstrap đã niêm phong cần tiếp nhận các request trên một độ lệch cổng (port offset) dịch chuyển
trong khi trì hoãn các tác vụ nền có tác dụng phụ cho đến khi được xác minh tường minh,
hãy export định nghĩa của nó bằng `defineRequestOnly(input, spec)` từ
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Hàm này
lọc bỏ các module chỉ chạy nền không có cổng lắng nghe hoặc topology được công khai,
áp dụng `spec.portOffset`, và niêm phong các lifecycle hook để các trình đọc metadata và
chủ sở hữu tiến trình thông thường không thể vô tình khởi động các worker đang bị trì hoãn.

## Các anti-pattern cần tránh {#anti-patterns}

- **Gọi các phương thức thay đổi trạng thái qua TCP plane công khai mà không có
  RBAC.** Các phương thức cấp operator làm thay đổi trạng thái ứng dụng — chỉ công khai
  chúng đằng sau cơ chế xác thực phù hợp.
- **Thực hiện các lời gọi chạy dài trên RPC.** Một số phương thức (triển khai, khôi phục bản sao lưu)
  có thể chạy trong nhiều phút — hãy ưu tiên mô hình fire-and-forget
  (khởi chạy tác vụ; sau đó poll trạng thái) thay vì giữ kết nối RPC trong thời gian dài.
- **Gửi dữ liệu telemetry chưa xác thực tới daemon.** Các worker được quản lý giữ lại các mục sao chép (replication entries) trong outbox của chúng. Hãy giám sát việc phân phối thông qua node đã đăng ký và các biên nhận lưu trữ bền vững của nó.
- **Coi `OmnitronSync` là một public API.** Đây là cơ chế kết nối nội bộ giữa các daemon (daemon-to-daemon).
  Cấu trúc của nó có thể thay đổi giữa các phiên bản phát hành mà không cần
  thông báo trước.

## Các service phát hành và kiểm toán (audit) {#release-and-audit-services}

`OmnitronRelease` cung cấp `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` và
`deployments`. Operator có thể sử dụng `previewTests` để kiểm tra danh sách test được chọn tại
phiên bản dự án (revision) yêu cầu trước khi bắt đầu quá trình build. Việc thực thi build và trạng thái artifact được tách biệt khỏi lịch sử
triển khai. Xem [Phát hành và xác minh](./releases.md) để biết quy trình làm việc.

`OmnitronAudit` cung cấp `available` và `list`, cả hai đều bị giới hạn quyền truy cập chỉ dành cho quản trị viên.
Hãy kiểm tra tính khả dụng trước khi diễn giải một kết quả trống là bằng chứng cho thấy không có
thao tác nào diễn ra. Nhật ký kiểm toán (audit trail) ghi lại ai đã yêu cầu các thay đổi trên control plane
và kết quả của chúng.

## Quản trị Console và SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Xem [Quyền truy cập Console](./access.md) để biết về giao dịch, kiểm toán và thu hồi quyền.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Xem [Không gian làm việc SSH](./terminal.md) để biết về quyền sở hữu, xác minh host và I/O nhị phân có giới hạn. Cả hai service đều được đăng ký trên master; chúng không phải là API quản lý người dùng của ứng dụng.


## Các service không gian làm việc tệp tin {#file-workspace-services}

| Tệp tin | Service id | Số phương thức | Giới hạn vai trò |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | danh tính service mesh đã xác thực |

`OmnitronFiles` là API dành riêng cho quản trị viên trên master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Mỗi lời gọi đều xác thực lại thẩm quyền của người dùng; các thao tác thay đổi dữ liệu và đọc nội dung đều yêu cầu mục đích kiểm toán (audit intent).

`OmnitronFileNode.invoke` chạy trên mỗi node và chỉ chấp nhận giao thức tệp tin định kiểu v1 đối với các service peer trên control plane đã được xác thực. Phương thức này thực thi quyền truy cập hệ điều hành, staging riêng tư và biên nhận ghi bền vững. Nó không phải là proxy RPC cho trình duyệt hay ứng dụng. Xem [Không gian làm việc tệp tin](./files.md).


Các thao tác dừng, tiếp tục, định tuyến và bàn giao phía bên nhận trong `OmnitronProject` chỉ chấp nhận thông tin xác thực máy đã được xác thực.
`stopStack` và `resumeInstalledStack` điều phối các thao tác này thay mặt cho operator.
Các node xác minh quyền sở hữu và quyền tiếp nhận (admission) trước khi áp dụng thay đổi. Các biên nhận
bền vững của chúng luôn sẵn sàng cho controller truy xuất sau khi kết nối truyền tải bị gián đoạn.

`OmnitronProject` cũng điều phối các migration PostgreSQL bổ sung đã qua rà soát
thông qua sáu phương thức (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), ủy quyền việc cô lập quyền ghi (writer fencing)
và lưu trữ bền vững kết quả cho service
`OmnitronPreservedDataOwner` chạy độc lập trên Unix socket cục bộ của bên nhận (`serveMigrationDataOwner`
từ `@omnitron-dev/omnitron/recovery-review`). Ngoài ra, `OmnitronFlows`
cung cấp `markNotificationsRead` (và `inboxFor` trên `notifications`) song song với
`OmnitronAlerts.markNotificationsRead` để đồng bộ hóa trạng thái đã đọc của hộp thư đến riêng tư
qua Netron (`daemon.inbox_changed`). Các thao tác thay đổi container trên
`OmnitronInfra` chấp nhận `ManagedContainerTarget` (`expectedContainerId`) để một
hành động cũ không thể tác động lên một container đã được tạo lại. Xem
[Các migration PostgreSQL bổ sung đã qua rà soát](./migrations.md#reviewed-additive-postgres-migrations).

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — service `OmnitronDaemon` + mô hình xác thực
- [Kiến trúc](./architecture.md) — nơi các service này hoạt động
- [CLI](./cli.md) — hầu hết các lệnh đều ánh xạ trực tiếp tới một phương thức tại đây
- [Console](./console.md) — ứng dụng web sử dụng cùng các service này
