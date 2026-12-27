---
sidebar_position: 6
id: "vi/omnitron/services-reference"
slug: "/vi/docs/omnitron/services-reference"
title: "Tham chiếu dịch vụ"
description: "Mọi dịch vụ RPC được daemon cung cấp — tên, phương thức và vai trò."
locale: "vi"
canonicalId: "omnitron/services-reference"
canonicalSha256: "b36b1d8b8dd81c21"
---

# Tham chiếu dịch vụ {#services-reference}

Tra cứu ID dịch vụ và số lượng phương thức công khai cho [mã nguồn đã lập chỉ mục](../reference/api-index.mdx) bên dưới. Vai trò, giới hạn truyền tải và các mô-đun được bật sẽ quyết định những lời gọi mà client có thể thực hiện. Quản trị viên cục bộ và một peer đã ghi danh sử dụng các dịch vụ khác nhau để xem xét việc truyền tải flow. [Xác thực daemon](./daemon.md#auth-flow)

Kiểm tra lại trang này từ thư mục gốc của kho lưu trữ trang web, thay thế đường dẫn mẫu
bằng bản checkout mã nguồn Omni mà bạn có riêng:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Lệnh kiểm tra đọc từng lớp dịch vụ và các phương thức `@Public` của chính nó từ daemon và dịch vụ kiểm tra tình trạng Titan được nhập vào, sau đó so sánh với bảng. Xem
[hướng dẫn checkout mã nguồn](../community/contributing.md#work-on-the-documentation).

## Chỉ mục nhanh {#quick-index}

| Tệp | ID dịch vụ (Netron) | Phương thức | Cổng vai trò (điển hình) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | đọc control-plane (trạng thái); quản trị viên Unix cục bộ (địa chỉ điều khiển và phát hành Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (quyền hiệu lực) + admin (tài khoản) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (đọc) + operator (thay đổi) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | hỗn hợp (5 allowAnonymous; 2 đã xác thực) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (đọc) + admin (thay đổi) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (lịch sử) + operator (triển khai/khôi phục phiên bản cũ) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (đăng ký, hủy đăng ký, thống kê) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Viewer đọc và operator thay đổi danh mục tài nguyên |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Operator xem trước đồ thị và gửi đề xuất phòng. Quản trị viên quản lý kích hoạt và phân phối. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Quản trị viên chuẩn bị, mời, thu hồi, phân phối và kiểm tra biên nhận của bộ điều khiển tiếp nhận. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Danh tính dịch vụ đã ghi danh và quyền tiếp nhận truyền tải cho thăm dò ngang hàng và biên nhận. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Viewer xem danh mục, operator điều khiển container, các thao tác máy chủ và cổng kết nối bị hạn chế |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer cho truy vấn và thống kê nhật ký, `service_role` cho `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Viewer xem danh mục, operator thao tác bundle, admin sửa chữa, diễn tập và chuyển đổi hệ thống |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Mỗi thao tác kiểm tra danh tính đã ghi danh, chữ ký hoặc bằng chứng riêng cho nghi thức đó. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Viewer đọc và xem xét, operator khởi động/dừng, quản trị viên quản lý đăng ký, tải lại cổng cục bộ và giao thức người nhận thông tin xác thực máy |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer xem danh mục, operator xem trước kiểm thử, nhật ký, bản dựng và chứng thực, admin cắt tỉa và ghi đè |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Quản trị viên thực thể qua Unix socket cục bộ riêng tư. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Thao tác phòng của operator, công cụ theo phạm vi lượt và bộ điều hợp kết nối cục bộ. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Đọc control-plane, sửa chữa hạn chế và các thao tác diễn tập chỉ dành cho máy |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Thống kê relay đã xác thực |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (đọc); operator/admin (thu nhận dữ liệu) |

Thành phần tham gia cụm được cung cấp trên các controller, worker và daemon độc lập:

| Tệp | ID dịch vụ (Netron) | Phương thức | Cổng vai trò |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | đọc đã xác thực và nhường quyền quản trị viên |

Cùng với supervisor lõi:

| Tệp | ID dịch vụ | Phương thức | Cổng vai trò |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | hỗn hợp — xem [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon cung cấp facade số liệu được bảo vệ theo vai trò của nó và nhập dịch vụ kiểm tra tình trạng Titan:

| Tệp | ID dịch vụ | Phương thức | Cổng vai trò |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Đọc mức viewer/control-plane (bao gồm `getStorageStatus`); `flush` mức operator/control-plane; `cleanup` và `evictApp` mức admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` và `ready` công khai, 5 phương thức chi tiết yêu cầu quyền đọc control-plane |

`OmnitronMetrics` yêu cầu cấp phép cho mọi phương thức. Dùng `omnitron doctor` để kiểm tra xem một daemon cụ thể đang mở những phương thức chẩn đoán nào cho một kết nối chưa xác thực. Lệnh này báo cáo mức độ phơi bày quan sát được dưới dạng `auth.anonymous-surface`.

## Quy ước đặt tên {#naming-convention}

Hầu hết các ID dịch vụ sử dụng dạng PascalCase `Omnitron<Subsystem>` không có
hậu tố phiên bản. `Health@1.0.0` là ngoại lệ và sẽ không được
đổi tên: ID này là dạng có phiên bản riêng của Netron, được khai báo bởi
`@omnitron-dev/titan-health` cho mọi ứng dụng nhập
mô-đun này, nên omnitron không có quyền thay đổi. Hãy truy vấn kèm theo hậu tố.

## Danh sách `availableServices` chứa gì {#what-availableservices-lists}

Khi `query_interface` thất bại, daemon sẽ ghi nhật ký các ID mà nó có.
Danh sách đó là một **tập cha** của trang này: các ứng dụng được quản lý đăng ký
các dịch vụ riêng của chúng vào cùng registry Netron. Một ứng dụng có thể
đăng ký `TransformWorker` cùng với các dịch vụ của chính daemon.
Một cái tên xuất hiện trong danh sách đó không phải là bằng chứng của một dịch vụ daemon, và việc nó không có
trên trang này cũng không phải là bằng chứng của một thiếu sót.

Truy vấn dịch vụ thông qua cơ chế giao diện chuẩn của Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI và ứng dụng web thực hiện chính xác điều này bên dưới. Các giao diện client có kiểu tĩnh
được xuất bản từ đường dẫn con `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); các dịch vụ khác có thể được truy vấn
không kiểu tĩnh qua `queryInterface(serviceId)`.

## Tóm tắt từng dịch vụ {#per-service-summary}

Mỗi tiểu mục liệt kê các phương thức bạn có thể gọi trực tiếp. Để xem đầy đủ
kiểu tham số và kiểu trả về, hãy tham khảo `src/services/<name>.rpc-service.ts`
và các kiểu `src/shared/dto/` mà nó nhập vào.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Quy tắc cảnh báo + gửi thông báo cho các ngưỡng do operator định nghĩa (chỉ số
vượt quá giá trị, ứng dụng gặp sự cố N lần, v.v.).

| Phương thức | Tác dụng |
| ------ | ------ |
| `getRules()` | Tất cả quy tắc cảnh báo |
| `createRule(...)` | Định nghĩa một quy tắc mới |
| `updateRule({id, updates})` | Vá một quy tắc |
| `deleteRule({id})` | Xóa một quy tắc |
| `getEvents({ruleId?, status?, limit?})` | Các sự kiện cảnh báo đã kích hoạt |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Đánh dấu là đã xác nhận |
| `getActiveAlerts()` | Các cảnh báo đang kích hoạt, chưa được giải quyết |
| `getSummary()` | Số lượng tổng hợp (đang mở / đã xác nhận / đã giải quyết) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Xác thực người dùng, quản lý phiên, cấp phát JWT.

| Phương thức | Tác dụng |
| ------ | ------ |
| `signIn(credentials)` | Bắt đầu một phiên; trả về JWT + ID phiên |
| `validateToken({token})` | Xác minh một JWT; trả về các claim |
| `validateSession({sessionId})` | Xác minh một ID phiên |
| `refreshSession({sessionId})` | Gia hạn thời hạn phiên |
| `signOut({sessionId})` | Hủy phiên |
| `getActiveSessions()` | Liệt kê các phiên đang hoạt động của chính người gọi |
| `changePassword({oldPassword, newPassword})` | Tự thay đổi mật khẩu |

`signIn`, `validateToken`, `validateSession`, `refreshSession` và
`signOut` đều là `allowAnonymous` (ID phiên / token chính là
thông tin xác thực). `getActiveSessions` và `changePassword` là
`@Public({ auth: true })` — bất kỳ người gọi đã xác thực nào cũng có thể thao tác trên
danh tính của chính mình (không bị giới hạn bởi vai trò admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Sao lưu, khôi phục và lập lịch cơ sở dữ liệu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Sao lưu một lần cho một cơ sở dữ liệu |
| `createArtifactBackup({project, stack, kind, bucket?})` | Chụp bản sao lưu `storage-objects` (bucket chỉ định rõ) hoặc `tor-keys` của một stack |
| `createAllBackups(...)` | Sao lưu mọi cơ sở dữ liệu đã đăng ký |
| `createFullBackup(...)` | Sao lưu đầy đủ bao gồm cả trạng thái ngoài cơ sở dữ liệu |
| `listBackups({database?})` | Liệt kê các bản sao lưu hiện có |
| `restoreBackup({backupId, operationId?})` | Khôi phục từ một bản sao lưu |
| `deleteBackup({backupId})` | Xóa một tệp sao lưu |
| `setSchedule({database, cron})` | Cấu hình lịch sao lưu định kỳ |
| `getSchedule({database})` | Đọc lịch hiện tại |
| `listSchedules()` | Mọi lịch đã được cấu hình |
| `getBackupStatus()` | Hạn mức truyền tải cơ sở dữ liệu hiệu lực, kết quả lập lịch, các lần chạy tiếp theo và phạm vi bao phủ stack |
| `removeSchedule({database})` | Xóa một lịch |
| `listOperations()` | Các biên nhận sao lưu và khôi phục đang chờ xử lý, bao gồm các bản sao lưu không xác định đã được xem xét |
| `getOperation({id})` | Đọc một biên nhận thao tác được giữ lại, hoặc `null` nếu không có |
| `cancelOperation({id, revision})` | Yêu cầu hủy đúng phiên bản thao tác đã được xem xét |
| `reconcileOperation({id, revision})` | Kiểm tra bằng chứng thực thi được giữ lại sau khi mất quyền sở hữu backend; không bao giờ phát lại tác động |
| `acknowledgeUnknownBackup({id, revision, reason})` | Ghi nhận quyết định của quản trị viên cho phép sao lưu mới trong khi vẫn giữ nguyên kết quả không xác định và hạn chế khôi phục; khả dụng từ 0.4.13 |

Được điều khiển bởi các lệnh `omnitron backup`. Các thao tác đọc (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) yêu cầu vai trò
`viewer`; mọi thao tác thay đổi đều yêu cầu `admin`.

Một ID thao tác xác định một lần thử;
việc tái sử dụng nó sẽ không thực thi lại việc sao lưu hoặc khôi phục. Đọc biên nhận mới nhất
trước khi hủy hoặc đối soát: một phiên bản đã thay đổi sẽ bị từ chối. Thao tác hủy
có thể trả về `cancelling` hoặc `unknown` trong khi chưa xác nhận hoàn tất, và không
hoàn tác các bản ghi cơ sở dữ liệu đã được áp dụng bởi quá trình khôi phục. Thao tác đối soát quan sát
tài nguyên thực thi đã ghi nhận; nó không thể suy luận thành công từ một tiến trình bị thiếu hoặc
phát lại một thao tác chưa được xác nhận. Việc xem xét quản trị ghi nhận tác nhân đã xác thực
và đúng phiên bản; nó không chứng nhận một tệp lưu trữ hay dừng một bộ thực thi. Xem
[xem xét bản sao lưu không xác định](./cli.md#backup-unknown-review) để biết điều kiện tiếp nhận trực tuyến/ngoại tuyến
và yêu cầu về runtime tương thích.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Truy cập tương thích tới các bản ghi thao tác cũ theo từng ứng dụng.

| Phương thức | Tác dụng |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Từ chối: sử dụng quy trình triển khai bản phát hành/stack |
| `rollback({app, deployedBy?})` | Từ chối trước khi có bất kỳ thay đổi nào; chọn bản phát hành trước đó thông qua quy trình stack |
| `getHistory({app?, limit?})` | Các bản ghi thao tác cũ được giữ lại; các nhãn không phải là bằng chứng về artifact |
| `listDeployableApps()` | Danh sách rỗng: không có trình thực thi artifact theo từng ứng dụng nào được cài đặt |

Các nhãn chiến lược lịch sử được giữ lại dưới dạng các yêu cầu đã ghi nhận, không phải bằng chứng về một đợt triển khai đã được thực thi.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Khám phá các mục tiêu do Omnitron quản lý trên Docker và SSH.

| Phương thức | Tác dụng |
| ------ | ------ |
| `discoverContainers()` | Quét Docker cục bộ |
| `discoverNodes({hosts})` | Quét SSH các host được chỉ định |
| `scanAll()` | Quét kết hợp |

Được sử dụng bởi `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus sự kiện liên tiến trình qua Netron. Ứng dụng web đăng ký tại đây để nhận
cập nhật giao diện trực tiếp.

| Phương thức | Tác dụng |
| ------ | ------ |
| `subscribe({channels, ...})` | Đăng ký một subscriber; trả về `subscriberId` |
| `unsubscribe()` | Hủy đăng ký thuộc quyền sở hữu của kết nối đang gọi |
| `getStats()` | Số lượng subscriber |

Cả ba phương thức đều cho phép viewer. Việc phát hành sự kiện diễn ra nội bộ trong daemon.

Các hằng số kênh có kiểu dữ liệu và payload sự kiện được xuất từ
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS`, `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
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

Các thao tác fleet liên node: đăng ký node, rút tải (drain), thiết lập vai trò.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listNodes()` | Tất cả các node đã đăng ký |
| `getNode({nodeId})` | Kiểm tra một node |
| `getSummary()` | Tình trạng tổng hợp / số lượng |
| `registerNode(registration)` | Thêm một node vào fleet |
| `removeNode({nodeId})` | Xóa node |
| `setRole({nodeId, role})` | Nâng cấp / hạ cấp vai trò của một node |
| `drainNode({nodeId})` | Rút toàn bộ workload khỏi một node |

Các thao tác đọc (`listNodes`, `getNode`, `getSummary`) kiểm soát quyền ở mức `viewer`;
các thao tác thay đổi (`registerNode`, `removeNode`, `setRole`, `drainNode`)
ở mức `operator`. Trình lập lịch ghi nhận trạng thái hoạt động cục bộ (liveness) đối chiếu với đăng ký của chính nó.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Các đầu dò kiểm tra sức khỏe chủ động — chạy kiểm tra HTTP / TCP / DB theo yêu cầu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `checkApp({appName, port?})` | Thăm dò một ứng dụng |
| `checkApps()` | Thăm dò mọi ứng dụng |
| `checkInfrastructure()` | Thăm dò Postgres / Redis / v.v. |
| `checkAll()` | Báo cáo sức khỏe toàn nền tảng |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Danh mục hạ tầng đã cấp phát, điều khiển container và ingress do host sở hữu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `getState()` | Toàn bộ trạng thái hạ tầng (container, biến môi trường, mạng) |
| `listContainers()` | Tất cả container được quản lý |
| `getConnectionInfo({service})` | Host / port / thông tin xác thực đã phân giải cho một dịch vụ logic |
| `getContainerLogs({container, tail?})` | Xem log cuối của một container |
| `startContainer({container})` | Khởi động một container được quản lý |
| `stopContainer({container})` | Dừng một container được quản lý |
| `removeContainer({container})` | Xóa một container được quản lý |
| `reviewStack` | Kiểm tra hạ tầng stack hiện có để bảo toàn mà không đối soát (reconcile) |
| `provisionStack` / `inspectHostServices` | Đối soát hoặc kiểm tra hạ tầng trên host đang thực thi |
| `observeHostStartup` | Thăm dò các unit được chọn trên host mà không đọc dòng lệnh, log hoặc thông tin xác thực |
| `selectGatewayModule` | Xác minh và chọn module Lua đã được rà soát trên một gateway được giữ lại dưới điểm dừng phía nhận |
| `configureHostIngress` / `getHostIngress` | Cấu hình quyền sở hữu ingress hoặc đọc trạng thái đã cấu hình/đã quan sát |
| `checkHostIngress` / `validateHostIngress` | Kiểm tra thay đổi được đề xuất và xác thực đầu vào công bố |
| `applyHostIngress` / `removeHostIngress` | Công bố hoặc gỡ bỏ ingress của một chủ sở hữu kèm kiểm tra thế hệ (generation) |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Khôi phục một chủ sở hữu hoặc hoàn tác một lượt tiếp quản bằng thế hệ kỳ vọng |
| `recoverHostIngress` | Khôi phục một quá trình công bố ingress bị gián đoạn |

Viewer có thể đọc danh mục và log. Việc khởi động, dừng và xóa container
yêu cầu quyền operator hoặc administrator. Thông tin chi tiết kết nối, cấp phát, kiểm tra
host và chọn gateway cho phép các operator, administrator và máy
đã xác thực. Cấu hình ingress, hoàn tác tiếp quản và khôi phục yêu cầu `admin`
hoặc `service_role`. Một thông tin xác thực dịch vụ chỉ cấp quyền cho các phương thức cho phép nó.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Tích hợp Kubernetes.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Liệt kê các pod |
| `getPod({name, namespace?})` | Lấy thông tin một pod |
| `deletePod({name, namespace?})` | Xóa pod |
| `getPodLogs({name, namespace?, tail?})` | Xem log cuối |
| `listDeployments({namespace?})` | Liệt kê các deployment |
| `scaleDeployment({name, replicas, namespace?})` | Thay đổi số lượng replica |
| `restartDeployment({name, namespace?})` | Khởi động lại luân phiên (rolling restart) |
| `listServices({namespace?})` | Liệt kê các service |
| `execInPod({pod, command, namespace?})` | Chạy lệnh trong pod |

Được điều khiển bởi `omnitron k8s ...`. Mọi phương thức đều yêu cầu quyền `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Truy vấn + truyền phát (streaming) log.

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc log |
| `getLogStats()` | Thống kê dung lượng + xoay vòng log theo từng ứng dụng |
| `getIngestionStats()` | Tổng số đã tiếp nhận / bị loại bỏ và độ sâu bộ đệm |
| `streamLogs({app?, level?, search?, tail?, since?})` | `tail` bản ghi gần nhất, theo thứ tự cũ nhất trước (mặc định 100) |

`omnitron logs` gọi `queryLogs` hoặc `streamLogs`. Lưu ý
bộ lọc toàn văn là `search`, không phải `grep`, và `streamLogs` là một thao tác
thăm dò (poll) — nó trả về một trang kết thúc tại thời điểm hiện tại, không giữ
kết nối đăng ký mở liên tục.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Sử dụng `OmnitronNodes` để kiểm tra một máy đã đăng ký, xem lịch sử sức khỏe hoặc quản lý phần mềm trên máy đó. Xem [Triển khai và khôi phục trên Linux](./cluster.md#linux-system-delivery) để biết thứ tự các thao tác.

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
| Khôi phục stage thụ động | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Phân phối và kích hoạt hệ thống | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Nâng cấp | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Triển khai backend được quản lý | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Bao gồm cơ chế thanh uptime mà ứng dụng web sử dụng để vẽ
các thanh khả dụng màu xanh lục/vàng/đỏ.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Tự động hóa Xec và shell, được dùng chung bởi Console, CLI và MCP cục bộ. Từ Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` và các run ID ổn định do bên gọi tạo ra dùng chung một hợp đồng thực thi bền vững. Mọi phương thức đều yêu cầu quyền `admin`; phiên của người dùng thật được xác thực lại tại ranh giới dịch vụ. Các thao tác thay đổi trạng thái phải ghi nhận ý định kiểm toán (audit intent) trước khi có hiệu lực.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createPipeline(definition)` | Định nghĩa một pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Thay thế có điều kiện định nghĩa đã được rà soát, giữ nguyên ID và lịch sử chạy của nó |
| `getPipeline({id})` | Đọc một pipeline, phiên bản (revision) và khả năng cập nhật có điều kiện của nó |
| `listPipelines()` | Liệt kê tất cả các định nghĩa đã đăng ký |
| `listWorkspace({project, stack?, limit?})` | Trả về các định nghĩa và tóm tắt lịch sử chạy cho workspace đã chọn. Các định nghĩa sử dụng mục tiêu hiện tại của chúng và các lần chạy sử dụng mục tiêu được ghi nhận tại thời điểm tiếp nhận. |
| `deletePipeline({id})` | Xóa một pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Lưu trữ bền vững một yêu cầu ổn định mà chưa thực thi nó |
| `startRun({runId, expectedDigest, params?})` | Nhận thực thi yêu cầu đã được rà soát một lần duy nhất, hoặc khôi phục biên nhận hiện có của nó |
| `resumeRun({runId, expectedDigest, params?})` | Tiếp tục từ điểm kiểm tra (checkpoint) đã được rà soát, bảo toàn công việc đã hoàn thành và chặn các hiệu ứng chưa chắc chắn |
| `reconcileRun({runId})` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối lại, giữ nguyên trạng thái hội tụ mục tiêu hoặc kết quả không xác định |
| `executePipeline({runId, id, expectedRevision, params?})` | Chuẩn bị và bắt đầu thông qua cùng một hợp đồng run-ID ổn định |
| `cancelRun({runId})` | Yêu cầu hủy và chờ quá trình thực thi thuộc quyền sở hữu |
| `getRunStatus({runId})` | Một lần chạy kèm đầu ra theo từng bước bị giới hạn dung lượng và thông tin chẩn đoán |
| `listRuns({pipelineId?, limit?})` | Tóm tắt lịch sử bị giới hạn số lượng; loại trừ đầu ra từng bước và tham số |

Xem [Tự động hóa Xec](./automation.md) để biết giới hạn thực thi, rà soát phiên bản, hủy bỏ và khôi phục lỗi. Một bước có `kind: "release"` mang theo `PipelineReleaseTarget`: project đã đăng ký, stack, app, danh tính artifact tạo ra và entry đã biên dịch tương đối theo gói. Chủ sở hữu thường trú đã được xác minh sẽ cung cấp tệp thực thi. Các bản ghi `PipelineReleaseExecution` theo từng lần thử giữ bằng chứng cài đặt và chủ sở hữu quan sát được tách biệt khỏi định nghĩa đã lưu. Xem [các bước bản phát hành được ghim](./automation.md#execute-a-pinned-release). Một tiến trình con không phải là sandbox cho mã agent không đáng tin cậy.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` chỉ dành cho `admin`: phương thức này thu thập các khai báo bootstrap trong các tiến trình con có giới hạn và lưu lại bản chụp thành công gần nhất. Nó trả về `refreshed` và `failures` theo từng ứng dụng, đồng thời giữ nguyên metadata trước đó nếu thất bại. Các thao tác ở quyền `viewer` như `getTopology` và `getTopologyWorkspace` báo cáo nguồn khai báo, thời điểm thu thập và cảnh báo độ phủ mà không import mã bootstrap. Xem [độ phủ khai báo](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` là một thao tác tường minh dành cho `viewer`. Phương thức này so sánh mã băm và số byte của các gói lưu trữ được giữ lại với danh mục phát hành, báo cáo các điểm vào đã cài đặt bị chỉnh sửa cùng metadata build của framework, và không bao giờ tạo biên nhận khởi chạy. Phía node tương ứng của nó, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, chấp nhận các khóa kiểm kê chủ sở hữu chuẩn hóa và cho phép người đọc là con người cùng các danh tính dịch vụ cụm đã xác thực truy cập. Cả hai đều chỉ đọc, có giới hạn, và không nằm trong luồng thăm dò trạng thái định kỳ. Xem [bằng chứng phát hành](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` là một thao tác dành cho `viewer`. Phương thức này trả về các kiểm tra điều kiện tiên quyết có gắn dấu thời gian, các thay đổi dự kiến và phạm vi chưa được xác minh một cách tường minh mà không cấp phát tài nguyên hay import các bootstrap của ứng dụng. Tên cấu hình đã nhập được phân giải về cùng phạm vi runtime như thao tác Start; báo cáo giữ nguyên tên project và stack công khai. Các luồng đọc đồng thời dùng chung một lượt kiểm tra đang thực thi. Xem [mức độ sẵn sàng trước khi khởi chạy](./console.md#stacks).

Bộ đăng ký project và stack cung cấp các kiểm tra phát hành, thao tác tài khoản, quyền sở hữu hạ tầng và biên nhận vòng đời theo từng node.

| Nhóm phương thức | Các phương thức |
| --------------- | ------- |
| Dự án | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Ứng dụng dự án và topology | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Không gian làm việc mục tiêu | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Danh mục stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Vòng đời | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Quyền sở hữu hạ tầng | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Cấu hình host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Tài khoản stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Dừng và tiếp tục trên node nhận | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Định tuyến và bàn giao trên node nhận | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Phân bổ vị trí | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Chuẩn bị bản phát hành | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Di trú và khôi phục | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Triển khai | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` chỉ dành cho `admin`. Khi không có `review`, phương thức này xem trước thao tác tải lại gateway trên cây làm việc cục bộ cho một thay đổi `lua/*.lua` duy nhất giữa hai commit Git 40 ký tự phân biệt dựa trên bản checkout đã gắn và container được giữ lại (`operation: 'reload'` hoặc `'adopt'`). Truyền chuỗi băm SHA-256 64 ký tự `review` được trả về sẽ áp dụng chính xác chuyển đổi đó và ghi nhật ký kiểm toán `project.infrastructure.reload-gateway` mà không lưu đường dẫn cục bộ, nội dung tệp hay quan sát từ worker.

`reviewGatewayPreparation` và `retryPublishedApplications` (cả hai đều chỉ dành cho `admin`) điều phối quá trình khôi phục đã qua xem xét sau khi một lượt tải lên gateway trực tiếp bị từ chối. `reviewGatewayPreparation` xác minh cả hai cây ứng dụng đã cài đặt, bộ chọn trực tiếp, thế hệ đang phục vụ và bằng chứng từ chối dưới một lease của host, rồi trả về `{ gatewayReview }`. Truyền `gatewayReview` vào `retryPublishedApplications` sẽ thực hiện một lần thử lại chỉ phần tĩnh duy nhất mà không cài đặt lại ứng dụng, không thay đổi bộ chọn hay tải lại gateway.

`updateProject({ name, path })` thay đổi vị trí đã đăng ký trong khi vẫn giữ nguyên tên project, lịch sử đăng ký, thiết lập stack đã bật và không gian tên workspace. Tên thư mục cơ sở không phải là yêu cầu đổi tên. Hãy dừng các stack đang chạy hoặc đang khởi động trước khi di chuyển một project sang thư mục phát hành khác. Cấu hình được tải lại từ đường dẫn mới trong lần khởi chạy tiếp theo. Đường dẫn bị từ chối sẽ giữ nguyên đăng ký hiện tại. Hãy dùng thư mục phát hành bất biến cho các lần cập nhật; nếu không, symlink `current` có thể thay đổi sẽ khiến định nghĩa tiến trình và danh tính gói đã cài đặt không khớp nhau.

Vai trò: toàn bộ thao tác đọc (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) yêu cầu quyền `viewer`; `startStack`, `stopStack` và `resumeInstalledStack` yêu cầu `operator`; CRUD project (`addProject`, `updateProject`, `removeProject`) và CRUD stack (`createStack`, `deleteStack`) yêu cầu `admin`. Các thao tác thay đổi mục tiêu (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) cũng yêu cầu `admin`. Chúng lưu trữ ý định mục tiêu, không phải cấu hình triển khai thực thi được. Xem [hợp đồng workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` và `stopStack({ project, stack, review?, keepInfrastructure? })` dùng chung cùng một chế độ boolean nghiêm ngặt. Bỏ trống hoặc truyền `false` sẽ xóa các container của stack sau khi ứng dụng dừng; `true` giữ lại chúng cùng quyền sở hữu tương ứng. Chuỗi, số và `null` đều không hợp lệ. Chế độ này là một phần của bản tóm tắt xem xét, kế hoạch node và giấy phép cụm đã ký; thay đổi nó sẽ làm mất hiệu lực bản xem xét. Biên nhận giữ lại đã xác nhận ghi nhận `keepInfrastructure: true`, `keptContainers` và danh sách `removedContainers` rỗng. Trường công khai `stopOperation.keepInfrastructure` mang chế độ đã chọn xuyên suốt các lần tải lại trang và backend. Việc giữ lại vẫn bảo toàn lựa chọn bản phát hành nhưng vô hiệu hóa tự động khởi chạy ứng dụng, giống như khi dừng hoàn toàn. Nó không bổ sung đường dẫn thực thi chỉ dành cho quản trị viên hay cấp quyền thay đổi trạng thái cho `viewer`.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD secret được mã hóa.

| Phương thức | Tác dụng |
| ------ | ------ |
| `get({key})` | Giải mã và đọc một secret |
| `set({key, value})` | Mã hóa và lưu trữ |
| `delete({key})` | Xóa |
| `list()` | Liệt kê các khóa (ẩn giá trị) |

Luôn yêu cầu vai trò `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Đồng bộ hóa trạng thái liên daemon (giao tiếp giữa các dịch vụ, dùng trong chế độ cụm).

| Phương thức | Tác dụng |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Kéo dữ liệu đồng bộ đang chờ xử lý |
| `issueAlertDrill()` | Đưa một sự cố kiểm thử có đánh dấu vào hàng đợi trên worker cho controller đã xác thực |
| `inspectAlertDrill(ticket)` | Đọc bằng chứng từ worker cho ticket gốc. Cả hai phương thức diễn tập đều yêu cầu `service_role`. |
| `ackDrained({ids})` | Xác nhận những dữ liệu mà bên gọi đã tiếp nhận bền vững |
| `getSyncStatus()` | Trạng thái đồng bộ hiện tại |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Đọc một trang giới hạn các metric lịch sử còn lưu giữ; dành cho `admin` hoặc danh tính dịch vụ |
| `acknowledgeReconciliation({proofs})` | Chốt bằng chứng lưu giữ dựa trên các bằng chứng cơ sở dữ liệu gắn với payload (chỉ danh tính dịch vụ) |

`drainBuffer` và `readUnverifiedMetrics` chấp nhận quản trị viên và máy đã xác thực. Chỉ `service_role` mới có thể xác nhận một lô đã rút hoặc chốt bằng chứng lịch sử. Quản trị viên kiểm tra và sửa chữa bản ghi thông qua `OmnitronNodes.reconcileNodeMetrics` trên controller. Kiểm tra là hành vi mặc định. Truyền `restore: true` để sửa chữa. Controller gắn từng lô với kết nối node đã xác thực của nó. Tất cả các vai trò đọc trên Console và máy đã xác thực đều có thể gọi `getSyncStatus`.

Sao chép trong môi trường production sử dụng kết nối mesh đã xác thực của master để kéo các lô `drainBuffer` từ mỗi slave. Master nạp xong một lô trước khi gọi `ackDrained`; các mục đang chờ vẫn sẵn sàng để thử lại cho đến khi được xác nhận. Các mục bị từ chối vẫn ở trạng thái chờ. Các mục bị loại bỏ vĩnh viễn được ghi nhật ký ở mức lỗi và được xác nhận tường minh.

Khi chẩn đoán quá trình sao chép, hãy kiểm tra các mục đang chờ, lần xác nhận gần nhất, khả năng kết nối tới node và nhật ký mesh. Giá trị đọc không khả dụng đồng nghĩa với trạng thái chưa xác định, không phải hàng đợi tồn đọng rỗng.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Kiểm kê thông tin host.

| Phương thức | Tác dụng |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | Thông tin CPU, bộ nhớ, điểm gắn kết, giao diện mạng ngoài, container và daemon đang chạy của host. Một lượt đọc mới sẽ chờ một lần thu thập dùng chung khi bản chụp trong cache đã cũ. |

Ứng dụng web sử dụng phương thức này cho thẻ thông tin host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` trả về thống kê chuyển tiếp cho các bên đọc được ủy quyền và các node ngang hàng trên master. Worker sử dụng giao thức `OmnitronSync` đã xác thực để sao chép nhật ký và metric. Controller sẽ xác nhận dữ liệu đã ghi bền vững. Xem [bằng chứng sao chép](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Các controller, worker và daemon độc lập báo cáo trạng thái tham gia của chúng. Một controller đã ghi danh sẽ báo cáo thêm lease PostgreSQL của mình.

| Phương thức | Tác dụng |
| --- | --- |
| `getClusterState()` | Thẩm quyền, lý do, epoch bền vững, độ mới của lease, leader quan sát được và số lượng node ngang hàng |
| `stepDown()` | Tự hạ cấp cục bộ và giải phóng epoch của controller này |
| `isLeader()` | Liệu node này có đang giữ một lease mới đã được xác nhận hay không |

Mọi thao tác đọc đều yêu cầu quyền `viewer`/`operator`/`admin` hoặc danh tính dịch vụ của control-plane. Thao tác tự hạ cấp yêu cầu quản trị viên. Các phương thức bỏ phiếu và heartbeat ẩn danh trước đây đã bị loại bỏ. Một quan sát về lease không phải là rào chắn (fence) cho các tác động từ xa; xem [điều phối cụm](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Tiếp nhận và truy vấn trace phân tán.

| Phương thức | Tác dụng |
| ------ | ------ |
| `ingestSpan(span)` | Đẩy một span đơn lẻ |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Lấy một trace |
| `queryTraces(filter)` | Lọc theo dịch vụ / thời lượng / trạng thái / khoảng thời gian |
| `getServiceMap()` | Topology gọi dịch vụ được suy xuất |

## Tóm tắt vai trò xác thực {#auth-role-recap}

| Vai trò     | Thành viên                         | Năng lực điển hình |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Kiểm tra chỉ đọc |
| `operator`  | `operator`, `admin`                | Vòng đời + mở rộng quy mô |
| `admin`     | chỉ `admin`                        | Thực thi tùy ý, tự động hóa, SSH, tắt hệ thống, secret, thay đổi vai trò |
| ẩn danh     | bất kỳ ai có quyền truy cập socket | `ping` và các điểm cuối đăng nhập/phiên công khai |

Các phương thức trên cùng một dịch vụ có thể có vai trò khác nhau:
- `OmnitronAuth.signIn` là ẩn danh; `OmnitronAuth.getActiveSessions` yêu cầu bất kỳ bên gọi nào đã xác thực (`@Public({ auth: true })`), hoạt động trên chính danh tính của bên gọi — không giới hạn chỉ cho `admin`.
- `OmnitronProject.listProjects` yêu cầu `viewer`; `OmnitronProject.startStack` yêu cầu `operator`; `OmnitronProject.deleteStack` yêu cầu `admin`.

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

Đoạn mã tương tự cũng hoạt động với một daemon từ xa bằng cách thay đổi URL
(`tcp://server:9700`).

### Khai báo bootstrap chỉ xử lý request — `defineRequestOnly` {#define-request-only}

Khi một bootstrap artifact đã niêm phong phải tiếp nhận các request trên một port offset
đã dịch chuyển trong khi trì hoãn các tác vụ nền có side-effect cho đến khi được xác minh tường minh,
hãy export định nghĩa của nó bằng `defineRequestOnly(input, spec)` từ
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Nó
lọc bỏ các module chỉ chạy nền không có cổng lắng nghe hoặc topology được expose,
áp dụng `spec.portOffset`, và niêm phong các lifecycle hook để các trình đọc metadata và
các process owner thông thường không thể vô tình khởi động các worker đang bị trì hoãn.

## Các anti-pattern {#anti-patterns}

- **Gọi các phương thức thay đổi trạng thái qua public TCP plane mà không có
  RBAC.** Các phương thức cấp operator làm thay đổi trạng thái ứng dụng — chỉ expose
  chúng sau lớp xác thực phù hợp.
- **Các lời gọi chạy lâu trên RPC.** Một số phương thức (deploy, khôi phục
  bản sao lưu) có thể chạy trong nhiều phút — hãy ưu tiên mô hình fire-and-forget
  (khởi chạy tác vụ; poll trạng thái) thay vì giữ một kết nối RPC kéo dài.
- **Gửi telemetry chưa xác thực tới daemon.** Các worker được quản lý giữ lại các mục replication trong outbox của chúng. Hãy giám sát quá trình phân phối thông qua node đã đăng ký và các biên nhận lưu trữ (persistence receipt) của nó.
- **Coi `OmnitronSync` là một public API.** Đây là cơ chế nội bộ giao tiếp giữa daemon với
  daemon. Cấu trúc của nó có thể thay đổi giữa các bản phát hành mà không
  báo trước.

## Các service phát hành và kiểm toán {#release-and-audit-services}

`OmnitronRelease` cung cấp `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` và
`deployments`. Operator có thể dùng `previewTests` để kiểm tra danh sách test được chọn tại
bản sửa đổi (revision) dự án được yêu cầu trước khi bắt đầu bản build. Quá trình thực thi build và trạng thái artifact được tách biệt với lịch sử
triển khai. Xem [Phát hành và xác minh](./releases.md) để biết quy trình làm việc.

`OmnitronAudit` cung cấp `available` và `list`, cả hai đều giới hạn cho quản trị viên.
Hãy kiểm tra tính khả dụng trước khi diễn giải một kết quả rỗng là bằng chứng rằng không có
thao tác nào diễn ra. Nhật ký kiểm toán (audit trail) ghi lại ai đã yêu cầu các thay đổi trên control-plane
và kết quả của chúng.

## Quản trị Console và SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Xem [Truy cập Console](./access.md) để biết về transaction, kiểm toán và thu hồi phiên.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Xem [Không gian làm việc SSH](./terminal.md) để biết về quyền sở hữu, xác minh host và I/O nhị phân có giới hạn. Cả hai service đều được đăng ký trên một master; chúng không phải là các API quản lý người dùng của ứng dụng.


## Các service không gian làm việc tệp {#file-workspace-services}

| Tệp | Service id | Số phương thức | Giới hạn vai trò |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + phiên người dùng đang hoạt động / CLI cục bộ đáng tin cậy |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | danh tính service mesh đã xác thực |

`OmnitronFiles` là API quản trị viên chỉ có trên master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Mỗi lời gọi đều xác thực lại thẩm quyền của người dùng; các thao tác thay đổi trạng thái và đọc nội dung yêu cầu phải có audit intent.

`OmnitronFileNode.invoke` chạy trên mỗi node và chỉ chấp nhận giao thức tệp định kiểu v1 (v1 typed file protocol) cho các peer service control-plane đã được xác thực. Nó triển khai quyền truy cập cấp OS, vùng staging riêng tư và các biên nhận ghi bền vững. Đây không phải là một RPC proxy cho trình duyệt hay ứng dụng. Xem [Không gian làm việc tệp](./files.md).


Các thao tác dừng, tiếp tục, định tuyến và bàn giao phía nhận trong `OmnitronProject` chỉ chấp nhận một thông tin xác thực máy (machine credential) đã được xác thực.
`stopStack` và `resumeInstalledStack` điều phối chúng thay mặt cho một operator.
Các node xác minh quyền sở hữu và quyền tiếp nhận (admission) trước khi áp dụng một thay đổi. Các biên nhận
bền vững của chúng vẫn khả dụng cho controller sau khi xảy ra gián đoạn truyền tải.

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — service `OmnitronDaemon` + mô hình xác thực
- [Kiến trúc](./architecture.md) — nơi các service này hoạt động
- [CLI](./cli.md) — hầu hết các lệnh ánh xạ trực tiếp tới một phương thức ở đây
- [Console](./console.md) — ứng dụng web sử dụng cùng các service này
