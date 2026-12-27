---
sidebar_position: 6
id: "vi/omnitron/services-reference"
slug: "/vi/docs/omnitron/services-reference"
title: "Tham chiếu dịch vụ"
description: "Mọi dịch vụ RPC được daemon cung cấp — tên, phương thức, vai trò."
locale: "vi"
canonicalId: "omnitron/services-reference"
canonicalSha256: "352aa6f39b4a7e18"
---

# Tham chiếu dịch vụ {#services-reference}

Tra cứu ID dịch vụ và số lượng phương thức công khai trong [mã nguồn đã lập chỉ mục](../reference/api-index.mdx) bên dưới. Vai trò, giới hạn truyền tải và các module được bật sẽ quyết định những lời gọi mà client có thể thực hiện. Quản trị viên cục bộ và một peer đã đăng ký sử dụng các dịch vụ khác nhau để xem xét một phiên truyền tải flow. [Xác thực daemon](./daemon.md#auth-flow)

Kiểm tra lại trang này từ thư mục gốc của kho lưu trữ trang web, thay thế đường dẫn mẫu
bằng bản checkout mã nguồn Omni bạn đã lấy riêng:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Quá trình kiểm tra đọc từng lớp dịch vụ cùng các phương thức `@Public` riêng của nó từ daemon và dịch vụ kiểm tra sức khỏe Titan được nhập vào, sau đó so sánh chúng với bảng. Xem
[hướng dẫn checkout mã nguồn](../community/contributing.md#work-on-the-documentation).

## Mục lục nhanh {#quick-index}

| Tệp | ID dịch vụ (Netron) | Phương thức | Cổng vai trò (thông thường) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | đọc control-plane (trạng thái); quản trị viên Unix cục bộ (địa chỉ điều khiển và xuất bản Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (quyền hiệu lực) + admin (tài khoản) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (đọc) + operator (thay đổi) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | hỗn hợp (5 allowAnonymous; 2 đã xác thực) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (đọc) + admin (thay đổi) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (lịch sử) + operator (triển khai/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (đăng ký, hủy đăng ký, thống kê) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Viewer đọc và operator thay đổi danh mục tài nguyên |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Operator xem trước đồ thị và gửi đề xuất room. Quản trị viên quản lý việc kích hoạt và phân phối. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Quản trị viên chuẩn bị, mời, thu hồi, phân phối và kiểm tra biên nhận của controller tiếp nhận. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Danh tính dịch vụ đã đăng ký và chấp nhận truyền tải cho thăm dò ngang hàng và biên nhận. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Viewer xem danh mục tài nguyên, operator điều khiển container, các hành động máy chủ và gateway bị hạn chế |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer cho truy vấn log và thống kê, `service_role` cho `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Viewer xem danh mục tài nguyên, operator thao tác bundle, admin sửa chữa, diễn tập và chuyển đổi trạng thái hệ thống |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Mỗi thao tác kiểm tra danh tính đã đăng ký, chữ ký hoặc bằng chứng riêng cho nghi thức đó. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Viewer đọc và xem xét, operator khởi động/dừng, quản trị viên quản lý đăng ký, tải lại gateway cục bộ và giao thức bên nhận thông tin xác thực máy |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer xem danh mục tài nguyên, operator xem trước kiểm thử, log, build và chứng thực, admin dọn dẹp và ghi đè |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Quản trị viên instance qua Unix socket cục bộ riêng tư. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator thực hiện hành động room, công cụ theo phạm vi lượt và adapter kết nối cục bộ. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Đọc control-plane, sửa chữa bị hạn chế và các thao tác diễn tập chỉ dành cho máy |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Thống kê relay đã xác thực |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (đọc); operator/admin (thu nạp dữ liệu) |

Khả năng tham gia cụm được cung cấp trên các controller, worker và daemon độc lập:

| Tệp | ID dịch vụ (Netron) | Phương thức | Cổng vai trò |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | đọc đã xác thực và hạ cấp quản trị viên |

Cùng với supervisor lõi:

| Tệp | ID dịch vụ | Phương thức | Cổng vai trò |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | hỗn hợp — xem [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon cung cấp facade số liệu được bảo vệ theo vai trò và nhập vào dịch vụ kiểm tra sức khỏe Titan:

| Tệp | ID dịch vụ | Phương thức | Cổng vai trò |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/control-plane đọc (bao gồm `getStorageStatus`); operator/control-plane `flush`; admin `cleanup` và `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` và `ready` công khai, 5 phương thức chi tiết yêu cầu quyền đọc control-plane |

`OmnitronMetrics` yêu cầu phân quyền cho mọi phương thức. Sử dụng `omnitron doctor` để kiểm tra những phương thức chẩn đoán nào một daemon cụ thể để lộ cho kết nối chưa xác thực. Lệnh này báo cáo mức độ lộ diện quan sát được dưới dạng `auth.anonymous-surface`.

## Quy ước đặt tên {#naming-convention}

Hầu hết các ID dịch vụ sử dụng dạng PascalCase `Omnitron<Subsystem>` và không có hậu tố phiên bản. `Health@1.0.0` là ngoại lệ và sẽ không bị đổi tên: ID này là dạng có phiên bản riêng của Netron, được khai báo bởi `@omnitron-dev/titan-health` cho mọi ứng dụng nhập module này, nên omnitron không có quyền thay đổi. Hãy truy vấn dịch vụ này kèm theo đầy đủ hậu tố.

## Những gì `availableServices` liệt kê {#what-availableservices-lists}

Khi một lời gọi `query_interface` thất bại, daemon sẽ ghi log danh sách các ID mà nó đang có.
Danh sách đó là một **tập cha** của trang này: các ứng dụng được quản lý cũng đăng ký
các dịch vụ riêng của chúng vào cùng registry Netron đó. Một ứng dụng có thể
đăng ký `TransformWorker` song song với các dịch vụ riêng của daemon.
Một cái tên xuất hiện trong danh sách đó không phải là bằng chứng về một dịch vụ của daemon, và việc nó vắng mặt
khỏi trang này cũng không phải là bằng chứng về một thiếu sót.

Truy vấn dịch vụ thông qua cơ chế giao diện chuẩn của Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI và webapp đều thực hiện chính xác điều này ở tầng bên dưới. Các giao diện client định kiểu
được xuất bản từ subpath `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); các dịch vụ khác có thể được truy vấn
không định kiểu thông qua `queryInterface(serviceId)`.

## Tóm tắt theo từng dịch vụ {#per-service-summary}

Mỗi tiểu mục liệt kê các phương thức bạn có thể gọi trực tiếp. Để xem đầy đủ
kiểu tham số và kiểu trả về, hãy tham khảo `src/services/<name>.rpc-service.ts`
và các kiểu trong `src/shared/dto/` mà tệp đó nhập vào.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Quy tắc cảnh báo + phân phối thông báo cho các ngưỡng do operator định nghĩa (chỉ số
vượt quá giá trị, ứng dụng gặp sự cố N lần, v.v.).

| Phương thức | Tác dụng |
| ------ | ------ |
| `getRules()` | Tất cả quy tắc cảnh báo |
| `createRule(...)` | Định nghĩa một quy tắc mới |
| `updateRule({id, updates})` | Cập nhật một phần quy tắc |
| `deleteRule({id})` | Xóa một quy tắc |
| `getEvents({ruleId?, status?, limit?})` | Các sự kiện cảnh báo đã kích hoạt |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Đánh dấu là đã xác nhận |
| `getActiveAlerts()` | Các cảnh báo đang kích hoạt, chưa được xử lý |
| `getSummary()` | Số liệu tổng hợp (open / acknowledged / resolved) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Xác thực người dùng, quản lý phiên và cấp phát JWT.

| Phương thức | Tác dụng |
| ------ | ------ |
| `signIn(credentials)` | Bắt đầu một phiên; trả về JWT + ID phiên |
| `validateToken({token})` | Xác minh JWT; trả về các claim |
| `validateSession({sessionId})` | Xác minh ID phiên |
| `refreshSession({sessionId})` | Gia hạn thời hạn phiên |
| `signOut({sessionId})` | Hủy phiên |
| `getActiveSessions()` | Liệt kê các phiên đang hoạt động của chính bên gọi |
| `changePassword({oldPassword, newPassword})` | Tự đổi mật khẩu |

`signIn`, `validateToken`, `validateSession`, `refreshSession` và
`signOut` đều là `allowAnonymous` (ID phiên / token chính là
thông tin xác thực). `getActiveSessions` và `changePassword` là
`@Public({ auth: true })` — bất kỳ bên gọi đã xác thực nào, thao tác trên
chính danh tính của mình (không giới hạn chỉ dành cho admin).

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
| `setSchedule({database, cron})` | Cấu hình lịch sao lưu định kỳ |
| `getSchedule({database})` | Đọc lịch hiện tại |
| `listSchedules()` | Mọi lịch đã cấu hình |
| `getBackupStatus()` | Hạn mức truyền tải cơ sở dữ liệu hiệu lực, kết quả lịch trình, lần chạy tiếp theo và phạm vi bao phủ stack |
| `removeSchedule({database})` | Xóa một lịch trình |
| `listOperations()` | Các biên nhận sao lưu và khôi phục đang chờ xử lý, bao gồm các bản sao lưu không xác định đã được xem xét |
| `getOperation({id})` | Đọc biên nhận thao tác được lưu giữ, hoặc `null` khi không có |
| `cancelOperation({id, revision})` | Yêu cầu hủy đúng bản sửa đổi thao tác đã được xem xét |
| `reconcileOperation({id, revision})` | Kiểm tra bằng chứng thực thi được lưu giữ sau khi mất quyền sở hữu backend; không bao giờ phát lại hiệu ứng |
| `acknowledgeUnknownBackup({id, revision, reason})` | Ghi nhận quyết định của quản trị viên cho phép thực hiện bản sao lưu mới trong khi vẫn giữ nguyên kết quả không xác định và hạn chế khôi phục; khả dụng từ phiên bản 0.4.13 |

Được điều khiển bởi các lệnh `omnitron backup`. Các thao tác đọc (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) yêu cầu quyền
`viewer`; mọi thao tác thay đổi dữ liệu đều yêu cầu quyền `admin`.

Một ID thao tác xác định một lần thử;
việc tái sử dụng nó sẽ không thực thi lại quá trình sao lưu hoặc khôi phục. Đọc biên nhận mới nhất
trước khi hủy hoặc đối soát: nếu bản sửa đổi đã thay đổi, yêu cầu sẽ bị từ chối. Thao tác hủy
có thể trả về `cancelling` hoặc `unknown` trong khi việc hoàn tất chưa được xác nhận, và không
hoàn tác các bản ghi vào cơ sở dữ liệu đã được áp dụng bởi quá trình khôi phục. Đối soát quan sát
tài nguyên thực thi đã được ghi nhận; nó không thể suy luận thành công từ một tiến trình bị thiếu hoặc
phát lại một thao tác chưa được xác nhận. Việc xem xét quản trị ghi nhận tác nhân đã xác thực
và đúng bản sửa đổi; nó không chứng nhận tệp lưu trữ hay dừng trình thực thi. Xem
[xem xét bản sao lưu không xác định](./cli.md#backup-unknown-review) để biết điều kiện chấp nhận trực tuyến/ngoại tuyến
và yêu cầu về runtime tương thích.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Truy cập tương thích tới các bản ghi thao tác theo từng ứng dụng cũ.

| Phương thức | Tác dụng |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Từ chối: hãy sử dụng quy trình triển khai bản phát hành/stack |
| `rollback({app, deployedBy?})` | Từ chối trước khi thực hiện bất kỳ thay đổi nào; hãy chọn bản phát hành trước đó thông qua quy trình stack |
| `getHistory({app?, limit?})` | Các bản ghi thao tác cũ được giữ lại; các nhãn không phải là bằng chứng artifact |
| `listDeployableApps()` | Danh sách rỗng: không có bộ thực thi artifact theo từng ứng dụng nào được cài đặt |

Các nhãn chiến lược lịch sử được giữ lại dưới dạng các yêu cầu đã ghi nhận, không phải bằng chứng về một đợt triển khai đã thực thi.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Khám phá các mục tiêu do Omnitron quản lý trên Docker và SSH.

| Phương thức | Tác dụng |
| ------ | ------ |
| `discoverContainers()` | Quét Docker cục bộ |
| `discoverNodes({hosts})` | Quét qua SSH các host được chỉ định |
| `scanAll()` | Quét kết hợp |

Được sử dụng bởi `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus sự kiện liên tiến trình qua Netron. Webapp đăng ký nhận tại đây để
cập nhật giao diện trực tiếp.

| Phương thức | Tác dụng |
| ------ | ------ |
| `subscribe({channels, ...})` | Đăng ký một thuê bao; trả về `subscriberId` |
| `unsubscribe()` | Hủy đăng ký thuộc quyền sở hữu của kết nối đang gọi |
| `getStats()` | Số lượng thuê bao |

Cả ba phương thức đều cho phép người xem (`viewer`). Việc phát sự kiện là nội bộ của daemon.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Các thao tác cụm (fleet) liên node: đăng ký node, rút tải, thiết lập vai trò.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listNodes()` | Tất cả các node đã đăng ký |
| `getNode({nodeId})` | Kiểm tra một node |
| `getSummary()` | Trạng thái sức khỏe / số lượng tổng hợp |
| `registerNode(registration)` | Thêm một node vào cụm (fleet) |
| `removeNode({nodeId})` | Xóa node |
| `setRole({nodeId, role})` | Nâng cấp / hạ cấp vai trò của một node |
| `drainNode({nodeId})` | Rút các workload khỏi một node |

Các thao tác đọc (`listNodes`, `getNode`, `getSummary`) yêu cầu quyền `viewer`;
các thao tác thay đổi (`registerNode`, `removeNode`, `setRole`, `drainNode`)
yêu cầu quyền `operator`. Bộ lập lịch ghi nhận trạng thái hoạt động cục bộ đối với bản đăng ký của chính nó.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Các đầu dò kiểm tra sức khỏe chủ động — chạy các kiểm tra HTTP / TCP / DB theo yêu cầu.

| Phương thức | Tác dụng |
| ------ | ------ |
| `checkApp({appName, port?})` | Kiểm tra một ứng dụng |
| `checkApps()` | Kiểm tra mọi ứng dụng |
| `checkInfrastructure()` | Kiểm tra Postgres / Redis / v.v. |
| `checkAll()` | Báo cáo sức khỏe toàn nền tảng |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Danh mục hạ tầng đã cấp phát, điều khiển container và ingress thuộc sở hữu của host.

| Phương thức | Tác dụng |
| ------ | ------ |
| `getState()` | Toàn bộ trạng thái hạ tầng (container, biến môi trường, mạng) |
| `listContainers()` | Tất cả container được quản lý |
| `getConnectionInfo({service})` | Host / cổng / thông tin xác thực đã phân giải cho một dịch vụ logic |
| `getContainerLogs({container, tail?})` | Xem phần cuối log của một container |
| `startContainer({container})` | Khởi động một container được quản lý |
| `stopContainer({container})` | Dừng một container được quản lý |
| `removeContainer({container})` | Xóa một container được quản lý |
| `reviewStack` | Kiểm tra hạ tầng stack hiện có để bảo toàn mà không đối soát lại |
| `provisionStack` / `inspectHostServices` | Đối soát hoặc kiểm tra hạ tầng trên host đang thực thi |
| `observeHostStartup` | Thăm dò các đơn vị host đã chọn mà không đọc dòng lệnh, log hoặc thông tin xác thực |
| `selectGatewayModule` | Xác minh và chọn module Lua đã được rà soát trên một gateway được giữ lại trong quá trình dừng phía bên nhận |
| `configureHostIngress` / `getHostIngress` | Cấu hình quyền sở hữu ingress hoặc đọc trạng thái đã cấu hình/đã quan sát |
| `checkHostIngress` / `validateHostIngress` | Kiểm tra thay đổi được đề xuất và xác thực đầu vào phát hành |
| `applyHostIngress` / `removeHostIngress` | Phát hành hoặc gỡ bỏ ingress của một chủ sở hữu kèm kiểm tra thế hệ (generation) |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Khôi phục một chủ sở hữu hoặc hoàn tác một lượt tiếp quản bằng thế hệ dự kiến |
| `recoverHostIngress` | Khôi phục một lượt phát hành ingress bị gián đoạn |

Người xem (viewer) có thể đọc danh mục và log. Việc khởi động, dừng và xóa container
yêu cầu người vận hành (operator) hoặc quản trị viên (administrator). Chi tiết kết nối, cấp phát,
kiểm tra host và lựa chọn gateway cho phép người vận hành, quản trị viên và các máy đã
xác thực. Cấu hình ingress, hoàn tác tiếp quản và khôi phục yêu cầu `admin`
hoặc `service_role`. Thông tin xác thực dịch vụ chỉ cấp quyền cho các phương thức cho phép nó.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Tích hợp Kubernetes.

| Phương thức | Tác dụng |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Liệt kê các pod |
| `getPod({name, namespace?})` | Một pod |
| `deletePod({name, namespace?})` | Xóa pod |
| `getPodLogs({name, namespace?, tail?})` | Xem phần cuối log |
| `listDeployments({namespace?})` | Liệt kê các deployment |
| `scaleDeployment({name, replicas, namespace?})` | Điều chỉnh quy mô (scale) |
| `restartDeployment({name, namespace?})` | Khởi động lại luân phiên (rolling restart) |
| `listServices({namespace?})` | Liệt kê các service |
| `execInPod({pod, command, namespace?})` | Chạy lệnh trong pod |

Được điều khiển bởi `omnitron k8s ...`. Mọi phương thức đều yêu cầu `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Truy vấn log + truyền phát (streaming).

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc log |
| `getLogStats()` | Kích thước log và thống kê xoay vòng theo từng ứng dụng |
| `getIngestionStats()` | Tổng số bản ghi đã tiếp nhận / bị loại bỏ và độ sâu bộ đệm |
| `streamLogs({app?, level?, search?, tail?, since?})` | `tail` mục gần nhất, cũ nhất trước (mặc định 100) |

`omnitron logs` gọi `queryLogs` hoặc `streamLogs`. Lưu ý rằng
bộ lọc toàn văn là `search`, không phải `grep`, và `streamLogs` là một
cơ chế thăm dò (poll) — nó trả về một trang kết thúc tại thời điểm hiện tại, chứ không giữ một
kết nối đăng ký mở.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Sử dụng `OmnitronNodes` để kiểm tra một máy đã đăng ký, xem lịch sử sức khỏe hoặc quản lý phần mềm của máy đó. Xem [Phân phối và khôi phục Linux](./cluster.md#linux-system-delivery) để biết thứ tự các thao tác.

| Nhóm phương thức | Các phương thức |
| --------------- | ------- |
| Danh mục | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kiểm tra | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Lịch sử | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Khác | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon từ xa | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh và đo lường từ xa | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Sửa chữa lịch sử (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Các thao tác gói (bundle) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Diễn tập gửi cảnh báo](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Khôi phục giai đoạn thụ động | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Phân phối và kích hoạt hệ thống | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Nâng cấp | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Triển khai backend được quản lý | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Bao gồm cơ chế thanh thời gian hoạt động (uptime-bar) mà webapp sử dụng để vẽ
các thanh trạng thái khả dụng màu xanh lá/vàng/đỏ.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Tự động hóa Xec và shell, được dùng chung bởi Console, CLI và MCP cục bộ. Từ Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` và các ID lượt chạy ổn định do bên gọi tạo ra cùng chia sẻ một hợp đồng thực thi bền vững. Mọi phương thức đều yêu cầu `admin`; phiên người dùng được xác thực lại tại ranh giới dịch vụ. Các thao tác thay đổi phải ghi nhận ý định kiểm toán (audit intent) trước khi có hiệu lực.

| Phương thức | Tác dụng |
| ------ | ------ |
| `createPipeline(definition)` | Định nghĩa một pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Thay thế có điều kiện định nghĩa đã được rà soát, giữ nguyên ID và lịch sử chạy của nó |
| `getPipeline({id})` | Đọc một pipeline, bản sửa đổi (revision) và khả năng cập nhật có điều kiện của nó |
| `listPipelines()` | Liệt kê tất cả các định nghĩa đã đăng ký |
| `listWorkspace({project, stack?, limit?})` | Trả về các định nghĩa và tóm tắt lịch sử chạy cho workspace đã chọn. Các định nghĩa sử dụng mục tiêu hiện tại của chúng và các lượt chạy sử dụng mục tiêu được ghi nhận tại thời điểm tiếp nhận. |
| `deletePipeline({id})` | Xóa một pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Lưu trữ bền vững một yêu cầu ổn định mà không thực thi nó |
| `startRun({runId, expectedDigest, params?})` | Nhận quyền thực thi yêu cầu đã được rà soát một lần, hoặc khôi phục biên nhận hiện có của nó |
| `resumeRun({runId, expectedDigest, params?})` | Tiếp tục từ điểm kiểm tra (checkpoint) đã được rà soát, bảo toàn công việc đã hoàn thành và chặn các tác động không chắc chắn |
| `reconcileRun({runId})` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối lại, giữ nguyên trạng thái hội tụ mục tiêu hoặc kết quả không xác định |
| `executePipeline({runId, id, expectedRevision, params?})` | Chuẩn bị và bắt đầu thông qua cùng một hợp đồng ID lượt chạy ổn định |
| `cancelRun({runId})` | Yêu cầu hủy bỏ và chờ tiến trình thực thi thuộc sở hữu |
| `getRunStatus({runId})` | Một lượt chạy kèm đầu ra theo từng bước và thông tin chẩn đoán có giới hạn |
| `listRuns({pipelineId?, limit?})` | Tóm tắt lịch sử có giới hạn; loại trừ đầu ra từng bước và tham số |

Xem [Tự động hóa Xec](./automation.md) để biết các giới hạn thực thi, rà soát bản sửa đổi, hủy bỏ và khôi phục lỗi. Một bước `kind: "release"` mang theo một `PipelineReleaseTarget`: dự án đã đăng ký, stack, ứng dụng, định danh artifact của bên tạo và điểm vào đã biên dịch tương đối theo gói. Chủ sở hữu thường trú đã xác minh sẽ cung cấp tệp thực thi. Các bản ghi `PipelineReleaseExecution` theo từng lần thử giữ cho bằng chứng cài đặt và chủ sở hữu quan sát được tách biệt khỏi định nghĩa đã lưu. Xem [các bước phát hành được ghim](./automation.md#execute-a-pinned-release). Tiến trình con không phải là một sandbox cho mã agent không đáng tin cậy.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` chỉ dành cho quản trị viên: phương thức này thu thập các khai báo bootstrap trong các tiến trình con bị giới hạn và lưu trữ bền vững bản chụp thành công gần nhất. Nó trả về `refreshed` và các lỗi `failures` theo từng ứng dụng, giữ lại metadata trước đó khi gặp lỗi. `getTopology` và `getTopologyWorkspace` dành cho quyền `viewer` sẽ báo cáo nguồn khai báo, thời gian thu thập và cảnh báo phạm vi bao phủ mà không import mã bootstrap. Xem [phạm vi bao phủ khai báo](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` là một thao tác tường minh dành cho quyền `viewer`. Phương thức này so sánh mã băm và số byte của tệp lưu trữ được giữ lại với danh mục phát hành, báo cáo các điểm đầu vào đã cài đặt bị sửa đổi và metadata bản dựng framework, đồng thời không bao giờ tạo biên nhận khởi chạy. Phía node tương ứng của nó, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, chấp nhận các khóa kiểm kê owner chuẩn tắc và cho phép người đọc là con người cùng các danh tính dịch vụ cụm đã xác thực. Cả hai đều chỉ đọc, bị giới hạn và vắng mặt trong quá trình thăm dò trạng thái. Xem [bằng chứng phát hành](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` là một thao tác dành cho quyền `viewer`. Phương thức này trả về các kiểm tra điều kiện tiên quyết có gắn dấu thời gian, các thay đổi dự kiến và phạm vi chưa được xác minh tường minh mà không cấp phát tài nguyên hay import bootstrap ứng dụng. Các tên cấu hình được import phân giải về cùng phạm vi runtime như khi Start; báo cáo giữ nguyên tên dự án và stack công khai. Các tiến trình đọc đồng thời dùng chung một lượt kiểm tra đang chạy. Xem [mức độ sẵn sàng trước khi khởi chạy](./console.md#stacks).

Sổ đăng ký dự án và stack cung cấp các kiểm tra phát hành, thao tác tài khoản, quyền sở hữu hạ tầng và biên nhận vòng đời theo từng node.

| Nhóm phương thức | Các phương thức |
| ---------------- | --------------- |
| Dự án | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Ứng dụng và topology của dự án | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Không gian làm việc mục tiêu | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Kiểm kê stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Vòng đời | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Quyền sở hữu hạ tầng | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Cấu hình host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Tài khoản stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Dừng và tiếp tục phía node nhận | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Định tuyến và bàn giao phía node nhận | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Bố trí node | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Chuẩn bị bản phát hành | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Di trú và khôi phục | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Triển khai | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
chỉ dành cho quản trị viên. Khi không có `review`, phương thức này xem trước thao tác tải lại gateway trên cây làm việc cục bộ cho một thay đổi `lua/*.lua` duy nhất giữa hai Git commit 40 ký tự khác nhau trên bản checkout được gắn và container được giữ lại (`operation: 'reload'` hoặc `'adopt'`). Việc truyền chuỗi tóm tắt SHA-256 64 ký tự `review` được trả về sẽ áp dụng chính xác chuyển đổi đó và ghi nhật ký kiểm toán `project.infrastructure.reload-gateway` mà không ghi lại đường dẫn cục bộ, nội dung tệp hay các quan sát của worker.

`reviewGatewayPreparation` và `retryPublishedApplications` (cả hai đều chỉ dành cho quản trị viên)
điều phối quá trình khôi phục đã qua xét duyệt sau khi một lượt tải lên gateway trực tiếp bị từ chối.
`reviewGatewayPreparation` xác minh cả hai cây ứng dụng đã cài đặt, bộ chọn trực tiếp, thế hệ đang phục vụ và bằng chứng từ chối dưới khóa thuê host, trả về `{ gatewayReview }`. Truyền `gatewayReview` cho `retryPublishedApplications` sẽ thực hiện một lần thử lại chỉ dành cho nội dung tĩnh mà không cài đặt lại ứng dụng, thay đổi bộ chọn hay tải lại gateway.

`updateProject({ name, path })` thay đổi vị trí đã đăng ký trong khi vẫn giữ nguyên tên dự án, lịch sử đăng ký, cài đặt stack được bật và không gian tên workspace. Tên cơ sở của thư mục không phải là yêu cầu đổi tên. Hãy dừng các stack đang chạy hoặc đang khởi động trước khi di chuyển dự án sang một thư mục phát hành khác. Cấu hình sẽ được tải lại từ đường dẫn mới ở lần khởi động tiếp theo. Đường dẫn bị từ chối sẽ giữ nguyên thông tin đăng ký. Hãy sử dụng thư mục phát hành bất biến cho các bản cập nhật; nếu không, symlink `current` có thể thay đổi sẽ khiến định nghĩa tiến trình và danh tính gói đã cài đặt không khớp nhau.

Phân quyền: tất cả các thao tác đọc (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) yêu cầu quyền `viewer`; `startStack`, `stopStack` và `resumeInstalledStack` yêu cầu quyền `operator`; các thao tác CRUD dự án (`addProject`, `updateProject`, `removeProject`) và CRUD stack (`createStack`, `deleteStack`) yêu cầu quyền `admin`. Các thao tác thay đổi mục tiêu (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) cũng yêu cầu quyền `admin`. Chúng lưu trữ ý định mục tiêu, không phải cấu hình triển khai thực thi. Xem [hợp đồng workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` và
`stopStack({ project, stack, review?, keepInfrastructure? })` dùng chung cùng một chế độ boolean nghiêm ngặt. Nếu bỏ qua hoặc truyền `false`, các container của stack sẽ bị xóa sau khi ứng dụng dừng; `true` giữ lại chúng cùng quyền sở hữu của chúng. Chuỗi, số và `null` đều không hợp lệ. Chế độ này là một phần của chuỗi tóm tắt xét duyệt, kế hoạch node và giấy phép cụm đã ký; việc chuyển đổi chế độ sẽ làm mất hiệu lực bản xét duyệt. Biên nhận giữ lại đã được xác nhận ghi nhận `keepInfrastructure: true`, `keptContainers` và danh sách `removedContainers` rỗng. Trường công khai `stopOperation.keepInfrastructure` duy trì chế độ đã chọn qua các lần tải lại trang và backend. Việc giữ lại vẫn bảo toàn lựa chọn bản phát hành nhưng tắt tự động khởi động ứng dụng, tương tự như dừng hoàn toàn. Nó không bổ sung đường dẫn thực thi chỉ dành cho quản trị viên hay cấp quyền thay đổi cho `viewer`.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Thao tác CRUD bí mật được mã hóa.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `get({key})` | Giải mã và đọc một giá trị |
| `set({key, value})` | Mã hóa và lưu trữ |
| `delete({key})` | Xóa |
| `list()` | Liệt kê các khóa (ẩn giá trị) |

Luôn yêu cầu vai trò `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Đồng bộ hóa trạng thái liên daemon (giữa dịch vụ với dịch vụ, dùng trong chế độ cụm).

| Phương thức | Tác dụng |
| ----------- | -------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Kéo dữ liệu đồng bộ đang chờ xử lý |
| `issueAlertDrill()` | Đưa một sự cố kiểm thử có đánh dấu vào hàng đợi trên worker cho controller đã xác thực |
| `inspectAlertDrill(ticket)` | Đọc bằng chứng phía worker cho ticket gốc. Cả hai phương thức diễn tập đều yêu cầu `service_role`. |
| `ackDrained({ids})` | Xác nhận những gì bên gọi đã tiếp nhận bền vững |
| `getSyncStatus()` | Trạng thái đồng bộ hiện tại |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Đọc một trang giới hạn các số liệu lịch sử được giữ lại; dành cho quyền admin hoặc danh tính dịch vụ |
| `acknowledgeReconciliation({proofs})` | Đối soát bằng chứng được giữ lại với các bằng chứng cơ sở dữ liệu gắn với payload (chỉ dành cho danh tính dịch vụ) |

`drainBuffer` và `readUnverifiedMetrics` chấp nhận quản trị viên và các máy đã xác thực. Chỉ `service_role` mới có thể xác nhận một lô dữ liệu đã rút hoặc đối soát bằng chứng lịch sử. Quản trị viên kiểm tra và sửa chữa bản ghi thông qua `OmnitronNodes.reconcileNodeMetrics` trên controller. Kiểm tra là hành vi mặc định. Truyền `restore: true` để sửa chữa. Controller gắn từng lô với kết nối node đã xác thực của nó. Tất cả các vai trò đọc trên Console và máy đã xác thực đều có thể gọi `getSyncStatus`.

Quá trình nhân bản trên production sử dụng kết nối mesh đã xác thực của master để kéo các lô `drainBuffer` từ mỗi slave. Master nạp xong một lô trước khi gọi `ackDrained`; các mục đang chờ vẫn sẵn sàng để thử lại cho đến khi được xác nhận. Các mục bị từ chối vẫn ở trạng thái chờ. Các mục bị loại bỏ vĩnh viễn được ghi nhật ký ở mức lỗi và được xác nhận tường minh.

Hãy kiểm tra các mục đang chờ, xác nhận gần nhất, khả năng kết nối tới node và nhật ký mesh khi chẩn đoán nhân bản. Chỉ số không khả dụng có nghĩa là không xác định, chứ không phải hàng đợi tồn đọng đang trống.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Kiểm kê thông tin host.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `getSnapshot({ fresh? }?)` | CPU, bộ nhớ, điểm gắn kết, giao diện mạng ngoài, container của host và daemon đang chạy. Yêu cầu đọc mới sẽ chờ một lượt thu thập dùng chung khi bản chụp lưu đệm đã cũ. |

Ứng dụng web sử dụng phương thức này cho thẻ thông tin host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` trả về thống kê chuyển tiếp cho người đọc được ủy quyền và các node máy ngang hàng trên master. Các worker sử dụng giao thức `OmnitronSync` đã xác thực để nhân bản nhật ký và số liệu. Controller sẽ xác nhận dữ liệu đã ghi nhận bền vững. Xem [bằng chứng nhân bản](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Các controller, worker và daemon độc lập báo cáo trạng thái tham gia của chúng. Controller đã đăng ký còn báo cáo thêm khóa thuê PostgreSQL của mình.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `getClusterState()` | Thẩm quyền, lý do, epoch bền vững, độ mới của khóa thuê, leader được quan sát và số lượng peer |
| `stepDown()` | Tự hạ cấp cục bộ và giải phóng epoch của controller này |
| `isLeader()` | Node này có đang giữ khóa thuê còn mới đã được xác nhận hay không |

Tất cả thao tác đọc yêu cầu viewer/operator/admin hoặc danh tính dịch vụ control-plane. Thao tác tự hạ cấp yêu cầu quản trị viên. Các phương thức bỏ phiếu và nhịp tim ẩn danh trước đây đã bị loại bỏ. Quan sát khóa thuê không phải là hàng rào chặn cho các tác dụng từ xa; xem [điều phối cụm](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Thu thập + truy vấn dấu vết phân tán.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `ingestSpan(span)` | Đẩy một span đơn lẻ |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Lấy một trace |
| `queryTraces(filter)` | Lọc theo dịch vụ / thời lượng / trạng thái / khoảng thời gian |
| `getServiceMap()` | Topology lời gọi dịch vụ được suy xuất |

## Tóm tắt vai trò xác thực {#auth-role-recap}

| Vai trò     | Thành viên                         | Khả năng điển hình |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Kiểm tra chỉ đọc |
| `operator`  | `operator`, `admin`                | Vòng đời + mở rộng quy mô |
| `admin`     | Chỉ `admin`                        | Thực thi tùy ý, tự động hóa, SSH, tắt hệ thống, bí mật, thay đổi vai trò |
| anonymous   | bất kỳ ai có quyền truy cập socket | `ping` và các endpoint đăng nhập/phiên công khai |

Các phương thức trên cùng một dịch vụ có thể khác nhau về vai trò:
- `OmnitronAuth.signIn` là `anonymous` (ẩn danh);
  `OmnitronAuth.getActiveSessions` yêu cầu bất kỳ bên gọi đã xác thực nào
  (`@Public({ auth: true })`), thao tác trên chính danh tính của bên gọi
  — không bị giới hạn bởi quyền `admin`.
- `OmnitronProject.listProjects` dành cho `viewer`;
  `OmnitronProject.startStack` dành cho `operator`; `OmnitronProject.deleteStack`
  dành cho `admin`.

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

## Các anti-pattern {#anti-patterns}

- **Gọi các phương thức thay đổi trạng thái qua tầng TCP công khai mà không có
  RBAC.** Các phương thức cấp operator làm thay đổi trạng thái ứng dụng — chỉ được
  phơi bày sau lớp xác thực phù hợp.
- **Các lời gọi chạy dài trên RPC.** Một số phương thức (deploy, khôi phục bản
  sao lưu) có thể chạy hàng phút — hãy ưu tiên mô hình fire-and-forget
  (khởi chạy tiến trình; thăm dò trạng thái) thay vì giữ một kết nối RPC kéo dài.
- **Gửi telemetry chưa được xác thực tới daemon.** Các worker được quản lý giữ lại các mục sao chép (replication entry) trong outbox của chúng. Hãy theo dõi việc truyền tải thông qua node đã đăng ký và các biên nhận lưu trữ của nó.
- **Xem `OmnitronSync` như một API công khai.** Đây là cơ chế kết nối nội bộ giữa
  các daemon. Cấu trúc của nó có thể thay đổi giữa các phiên bản phát hành mà
  không báo trước.

## Các service phát hành và kiểm toán {#release-and-audit-services}

`OmnitronRelease` cung cấp `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` và
`deployments`. Người vận hành có thể dùng `previewTests` để kiểm tra danh sách kiểm thử được chọn tại
phiên bản dự án được yêu cầu trước khi bắt đầu build. Quá trình thực thi build và trạng thái artifact được tách biệt khỏi lịch sử
triển khai. Xem [Phát hành và xác minh](./releases.md) để biết quy trình làm việc.

`OmnitronAudit` cung cấp `available` và `list`, cả hai đều giới hạn cho quản trị viên.
Hãy kiểm tra tính khả dụng trước khi diễn giải một kết quả rỗng là bằng chứng cho thấy không có
thao tác nào diễn ra. Nhật ký kiểm toán (audit trail) ghi lại ai đã yêu cầu các thay đổi
trên control plane và kết quả của chúng.

## Quản trị Console và SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Xem [Quyền truy cập Console](./access.md) để biết về giao dịch, kiểm toán và thu hồi phiên.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Xem [Không gian làm việc SSH](./terminal.md) để biết về quyền sở hữu, xác minh host và I/O nhị phân có giới hạn. Cả hai service đều được đăng ký trên master; chúng không phải là các API quản lý người dùng của ứng dụng.


## Các service không gian làm việc tệp {#file-workspace-services}

| Tệp | ID service | Phương thức | Giới hạn vai trò |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + phiên người dùng trực tiếp / CLI cục bộ tin cậy |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | danh tính service mesh đã xác thực |

`OmnitronFiles` là API quản trị chỉ chạy trên master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Mỗi lời gọi đều xác thực lại thẩm quyền của con người; các thao tác thay đổi dữ liệu và đọc nội dung đều yêu cầu mục đích kiểm toán (audit intent).

`OmnitronFileNode.invoke` chạy trên từng node và chỉ chấp nhận giao thức tệp định kiểu v1 đối với các service peer trên control plane đã được xác thực. Nó triển khai quyền truy cập hệ điều hành, vùng đệm (staging) riêng tư và các biên nhận ghi bền vững. Đây không phải là một RPC proxy cho trình duyệt hay ứng dụng. Xem [Không gian làm việc tệp](./files.md).


Các thao tác dừng, tiếp tục, định tuyến và bàn giao phía nhận trong `OmnitronProject` chỉ chấp nhận thông tin xác thực máy đã được xác thực.
`stopStack` và `resumeInstalledStack` điều phối các thao tác này thay mặt cho người vận hành.
Các node xác minh quyền sở hữu và quyền tiếp nhận (admission) trước khi áp dụng thay đổi. Các biên nhận
bền vững của chúng vẫn khả dụng cho controller sau khi xảy ra gián đoạn kết nối truyền tải.

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — service `OmnitronDaemon` + mô hình xác thực
- [Kiến trúc](./architecture.md) — nơi các service này hoạt động
- [CLI](./cli.md) — hầu hết các lệnh ánh xạ trực tiếp tới một phương thức tại đây
- [Console](./console.md) — ứng dụng web sử dụng cùng các service này
