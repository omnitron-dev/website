---
sidebar_position: 6
id: "vi/omnitron/services-reference"
slug: "/vi/docs/omnitron/services-reference"
title: "Tài liệu tham chiếu dịch vụ"
description: "Mọi dịch vụ RPC được daemon cung cấp — tên, phương thức, vai trò."
locale: "vi"
canonicalId: "omnitron/services-reference"
canonicalSha256: "26d180535d4e0957"
---

# Tài liệu tham chiếu dịch vụ {#services-reference}

Tra cứu ID dịch vụ và số lượng phương thức công khai cho [mã nguồn đã lập chỉ mục](../reference/api-index.mdx) bên dưới. Vai trò, giới hạn transport và các module được bật quyết định những lệnh gọi nào client có thể thực hiện. Quản trị viên cục bộ và peer đã đăng ký sử dụng các dịch vụ khác nhau để xem xét quá trình chuyển giao flow. [Xác thực daemon](./daemon.md#auth-flow)

Kiểm tra lại trang này từ thư mục gốc của repository trang web, thay thế đường dẫn mẫu bằng bản checkout mã nguồn Omni bạn đã lấy riêng:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Quá trình kiểm tra sẽ đọc từng lớp dịch vụ và các phương thức `@Public` riêng của nó từ daemon cũng như dịch vụ kiểm tra sức khỏe Titan được import, sau đó đối chiếu với bảng. Xem [hướng dẫn checkout mã nguồn](../community/contributing.md#work-on-the-documentation).

## Chỉ mục nhanh {#quick-index}

| Tệp | ID dịch vụ (Netron) | Phương thức | Kiểm soát vai trò (tiêu biểu) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | đọc control-plane (trạng thái); quản trị viên Unix cục bộ (địa chỉ điều khiển và công bố Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (quyền hiệu lực) + admin (tài khoản) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + phiên người dùng trực tiếp / CLI cục bộ tin cậy |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (đọc) + operator (thay đổi) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | hỗn hợp (5 allowAnonymous; 2 yêu cầu xác thực) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (đọc) + admin (thay đổi) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (lịch sử) + operator (triển khai/khôi phục phiên bản trước) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (đăng ký, hủy đăng ký, thống kê) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Viewer đọc và operator thay đổi danh mục tài nguyên |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Operator xem trước đồ thị và gửi đề xuất room. Quản trị viên quản lý kích hoạt và bàn giao. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Quản trị viên chuẩn bị, mời, thu hồi, bàn giao và kiểm tra biên nhận của controller bên nhận. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Danh tính dịch vụ đã đăng ký và chấp nhận chuyển giao cho peer probe và biên nhận. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Viewer xem danh mục tài nguyên, operator điều khiển container, các thao tác host và gateway bị hạn chế |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer cho truy vấn nhật ký và thống kê, `service_role` cho `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Viewer xem danh mục tài nguyên, operator thao tác bundle, admin sửa chữa, diễn tập và chuyển đổi hệ thống |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Mỗi thao tác kiểm tra danh tính đã đăng ký, chữ ký hoặc bằng chứng dành riêng cho nghi thức. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + phiên người dùng trực tiếp / CLI cục bộ tin cậy |
| `project.rpc-service.ts` | `OmnitronProject` | 80 | Viewer đọc và xem xét, operator khởi động/dừng, quản trị viên quản lý đăng ký, thông tin xác thực máy chạy giao thức bên nhận |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer xem danh mục tài nguyên, operator xem trước kiểm thử, nhật ký, build và chứng thực, admin dọn dẹp và ghi đè |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Quản trị viên instance qua Unix socket cục bộ riêng tư. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Thao tác room của operator, công cụ theo phạm vi lượt và các adapter kết nối cục bộ. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Đọc control-plane, sửa chữa bị hạn chế và các thao tác diễn tập chỉ dành cho máy |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Thống kê relay đã xác thực |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (đọc); operator/admin (thu nhận) |

Quyền tham gia cụm được cung cấp trên controller, worker và daemon độc lập:

| Tệp | ID dịch vụ (Netron) | Phương thức | Kiểm soát vai trò |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | đọc đã xác thực và hạ cấp quản trị viên |

Cùng với supervisor lõi:

| Tệp | ID dịch vụ | Phương thức | Kiểm soát vai trò |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | hỗn hợp — xem [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon cung cấp facade metrics được bảo vệ theo vai trò và import dịch vụ kiểm tra sức khỏe Titan:

| Tệp | ID dịch vụ | Phương thức | Kiểm soát vai trò |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/control-plane đọc (bao gồm `getStorageStatus`); operator/control-plane `flush`; admin `cleanup` và `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` và `ready` công khai, 5 phương thức chi tiết yêu cầu quyền đọc control-plane |

`OmnitronMetrics` yêu cầu cấp quyền cho mọi phương thức. Dùng `omnitron doctor` để kiểm tra những phương thức chẩn đoán nào mà một daemon cụ thể đang mở cho kết nối chưa xác thực. Công cụ này báo cáo bề mặt lộ lọt quan sát được dưới dạng `auth.anonymous-surface`.

## Quy ước đặt tên {#naming-convention}

Hầu hết các ID dịch vụ sử dụng dạng PascalCase `Omnitron<Subsystem>` và không có hậu tố phiên bản. `Health@1.0.0` là ngoại lệ và sẽ không bị đổi tên: ID này là dạng có phiên bản riêng của Netron, được `@omnitron-dev/titan-health` khai báo cho mọi ứng dụng import module này, nên omnitron không có quyền thay đổi. Hãy truy vấn dịch vụ này kèm theo đầy đủ hậu tố.

## Danh sách `availableServices` chứa gì {#what-availableservices-lists}

Khi `query_interface` thất bại, daemon sẽ ghi nhật ký các ID mà nó hiện có. Danh sách đó là một **tập cha** của trang này: các ứng dụng được quản lý cũng tự đăng ký dịch vụ của riêng chúng vào cùng registry Netron. Một ứng dụng có thể đăng ký `TransformWorker` bên cạnh các dịch vụ riêng của daemon. Một tên xuất hiện trong danh sách đó không phải là bằng chứng về dịch vụ của daemon, và việc nó vắng mặt trên trang này cũng không phải là dấu hiệu thiếu sót.

Truy vấn dịch vụ thông qua cơ chế interface chuẩn của Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI và webapp cũng thực hiện chính xác điều này bên dưới. Các client interface có định kiểu được phát hành từ subpath `@omnitron-dev/omnitron/dto/services` (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IInfraService`); các dịch vụ khác có thể được truy vấn không định kiểu qua `queryInterface(serviceId)`.

## Tóm tắt từng dịch vụ {#per-service-summary}

Mỗi mục con liệt kê các phương thức bạn có thể gọi trực tiếp. Để xem đầy đủ kiểu tham số và kiểu trả về, hãy tham khảo `src/services/<name>.rpc-service.ts` và các kiểu `src/shared/dto/` được tệp đó import.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Quy tắc cảnh báo + gửi thông báo cho các ngưỡng do operator định nghĩa (metric vượt ngưỡng, ứng dụng crash N lần, v.v.).

| Phương thức | Tác dụng |
| ------ | ------ |
| `getRules()` | Tất cả quy tắc cảnh báo |
| `createRule(...)` | Định nghĩa một quy tắc mới |
| `updateRule({id, updates})` | Cập nhật một phần quy tắc |
| `deleteRule({id})` | Xóa một quy tắc |
| `getEvents({ruleId?, status?, limit?})` | Các sự kiện cảnh báo đã kích hoạt |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Đánh dấu là đã xác nhận |
| `getActiveAlerts()` | Các cảnh báo đang kích hoạt, chưa được xử lý |
| `getSummary()` | Số lượng tổng hợp (open / acknowledged / resolved) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Xác thực người dùng, quản lý phiên, cấp phát JWT.

| Phương thức | Tác dụng |
| ------ | ------ |
| `signIn(credentials)` | Bắt đầu một phiên; trả về JWT + ID phiên |
| `validateToken({token})` | Xác minh JWT; trả về các claim |
| `validateSession({sessionId})` | Xác minh một ID phiên |
| `refreshSession({sessionId})` | Gia hạn thời hạn phiên |
| `signOut({sessionId})` | Hủy phiên |
| `getActiveSessions()` | Liệt kê các phiên đang hoạt động của chính bên gọi |
| `changePassword({oldPassword, newPassword})` | Tự đổi mật khẩu |

`signIn`, `validateToken`, `validateSession`, `refreshSession`, và `signOut` đều là `allowAnonymous` (ID phiên / token chính là thông tin xác thực). `getActiveSessions` và `changePassword` là `@Public({ auth: true })` — bất kỳ bên gọi đã xác thực nào cũng có thể thao tác trên chính danh tính của mình (không giới hạn chỉ dành cho admin).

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
| `getBackupStatus()` | Hạn mức truyền tải cơ sở dữ liệu hiệu lực, kết quả lịch trình, các lần chạy tiếp theo và mức độ bao phủ stack |
| `removeSchedule({database})` | Xóa một lịch trình |
| `listOperations()` | Các biên nhận sao lưu và khôi phục đang chờ xử lý, bao gồm các bản sao lưu không xác định đã được xem xét |
| `getOperation({id})` | Đọc một biên nhận thao tác được lưu giữ, hoặc `null` nếu không tồn tại |
| `cancelOperation({id, revision})` | Yêu cầu hủy đúng revision thao tác đã xem xét |
| `reconcileOperation({id, revision})` | Kiểm tra bằng chứng thực thi được lưu giữ sau khi mất quyền sở hữu backend; không bao giờ phát lại hiệu ứng |
| `acknowledgeUnknownBackup({id, revision, reason})` | Ghi nhận quyết định của quản trị viên cho phép tạo bản sao lưu mới trong khi vẫn giữ nguyên kết quả không xác định và hạn chế khôi phục; khả dụng từ 0.4.13 |

Được điều khiển bởi các lệnh `omnitron backup`. Các thao tác đọc (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) kiểm soát quyền ở mức `viewer`; mọi thao tác thay đổi dữ liệu đều yêu cầu `admin`.

Một operation ID định danh một lần thử; việc dùng lại nó sẽ không thực thi lại quá trình sao lưu hay khôi phục. Hãy đọc biên nhận mới nhất trước khi hủy hoặc đối soát: nếu revision đã thay đổi thì yêu cầu sẽ bị từ chối. Thao tác hủy có thể trả về `cancelling` hoặc `unknown` trong khi việc hoàn tất chưa được xác nhận, và không hoàn tác các ghi chép cơ sở dữ liệu đã được áp dụng bởi quá trình khôi phục. Đối soát chỉ quan sát tài nguyên thực thi đã ghi nhận; nó không thể suy đoán thành công từ việc thiếu tiến trình hay phát lại một thao tác chưa được xác nhận. Việc xem xét quản trị ghi nhận tác nhân đã xác thực và chính xác revision; thao tác này không chứng nhận tính hợp lệ của bản lưu trữ hay dừng trình thực thi. Xem [xem xét bản sao lưu không xác định](./cli.md#backup-unknown-review) để biết điều kiện chấp nhận trực tuyến/ngoại tuyến và yêu cầu về runtime tương thích.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Truy cập tương thích tới các bản ghi thao tác theo từng ứng dụng cũ.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `deployApp({app, version, strategy?, deployedBy?})` | Từ chối: sử dụng quy trình triển khai bản phát hành/stack |
| `rollback({app, deployedBy?})` | Từ chối trước khi thực hiện bất kỳ thay đổi nào; chọn bản phát hành trước đó thông qua quy trình stack |
| `getHistory({app?, limit?})` | Các bản ghi thao tác cũ được giữ lại; nhãn không phải là bằng chứng tạo tác |
| `listDeployableApps()` | Danh sách rỗng: không có trình thực thi tạo tác theo từng ứng dụng nào được cài đặt |

Các nhãn chiến lược lịch sử được giữ lại dưới dạng các yêu cầu đã ghi nhận, không phải bằng chứng về một đợt triển khai đã thực hiện.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Khám phá các mục tiêu được Omnitron quản lý trên Docker và SSH.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `discoverContainers()` | Quét Docker cục bộ |
| `discoverNodes({hosts})` | Quét qua SSH đối với các máy chủ được chỉ định |
| `scanAll()` | Quét kết hợp |

Được sử dụng bởi `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus sự kiện liên tiến trình qua Netron. Ứng dụng web đăng ký tại đây để nhận
cập nhật giao diện trực tiếp.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `subscribe({channels, ...})` | Đăng ký một subscriber; trả về `subscriberId` |
| `unsubscribe()` | Hủy đăng ký thuộc quyền sở hữu của kết nối đang gọi |
| `getStats()` | Số lượng subscriber |

Cả ba phương thức đều cho phép người xem (`viewer`). Việc phát hành sự kiện diễn ra nội bộ trong daemon.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Các thao tác cụm liên nút: đăng ký nút, rút tải (drain), thiết lập vai trò.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `listNodes()` | Tất cả các nút đã đăng ký |
| `getNode({nodeId})` | Kiểm tra một nút |
| `getSummary()` | Trạng thái hoạt động / số lượng tổng hợp |
| `registerNode(registration)` | Thêm một nút vào cụm |
| `removeNode({nodeId})` | Gỡ bỏ |
| `setRole({nodeId, role})` | Nâng cấp / hạ cấp vai trò của một nút |
| `drainNode({nodeId})` | Rút các workload khỏi một nút |

Các thao tác đọc (`listNodes`, `getNode`, `getSummary`) yêu cầu quyền `viewer`;
các thao tác thay đổi (`registerNode`, `removeNode`, `setRole`, `drainNode`)
yêu cầu `operator`. Bộ lập lịch ghi lại trạng thái hoạt động cục bộ dựa trên đăng ký của chính nó.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Kiểm tra trạng thái hoạt động chủ động — chạy kiểm tra HTTP / TCP / DB theo yêu cầu.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `checkApp({appName, port?})` | Kiểm tra một ứng dụng |
| `checkApps()` | Kiểm tra mọi ứng dụng |
| `checkInfrastructure()` | Kiểm tra Postgres / Redis / v.v. |
| `checkAll()` | Báo cáo trạng thái hoạt động toàn nền tảng |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Danh mục hạ tầng đã cấp phát, điều khiển container và ingress thuộc quyền sở hữu của máy chủ.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `getState()` | Toàn bộ trạng thái hạ tầng (container, biến môi trường, mạng) |
| `listContainers()` | Tất cả các container được quản lý |
| `getConnectionInfo({service})` | Máy chủ / cổng / thông tin xác thực đã phân giải cho một dịch vụ logic |
| `getContainerLogs({container, tail?})` | Theo dõi phần cuối log của một container |
| `startContainer({container})` | Khởi động một container được quản lý |
| `stopContainer({container})` | Dừng một container được quản lý |
| `removeContainer({container})` | Gỡ bỏ một container được quản lý |
| `reviewStack` | Kiểm tra hạ tầng stack hiện có để bảo toàn mà không đối soát lại |
| `provisionStack` / `inspectHostServices` | Đối soát hoặc kiểm tra hạ tầng trên máy chủ thực thi |
| `observeHostStartup` | Thăm dò các đơn vị máy chủ được chọn mà không đọc dòng lệnh, log hoặc thông tin xác thực |
| `selectGatewayModule` | Xác minh và chọn module Lua đã được rà soát trên một gateway được giữ lại dưới điểm dừng của bên nhận |
| `configureHostIngress` / `getHostIngress` | Cấu hình quyền sở hữu ingress hoặc đọc trạng thái đã cấu hình/đã quan sát |
| `checkHostIngress` / `validateHostIngress` | Kiểm tra thay đổi được đề xuất và xác thực dữ liệu đầu vào phát hành |
| `applyHostIngress` / `removeHostIngress` | Phát hành hoặc gỡ bỏ ingress của một chủ sở hữu kèm kiểm tra thế hệ (generation) |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Khôi phục chủ sở hữu hoặc hoàn tác việc tiếp quản bằng thế hệ kỳ vọng |
| `recoverHostIngress` | Khôi phục một quá trình phát hành ingress bị gián đoạn |

Người xem (`viewer`) có thể đọc danh mục và log. Việc khởi động, dừng và gỡ bỏ container
yêu cầu người vận hành (`operator`) hoặc quản trị viên (`administrator`). Chi tiết kết nối, cấp phát, kiểm tra
máy chủ và chọn gateway cho phép người vận hành, quản trị viên và các máy
đã xác thực. Cấu hình ingress, hoàn tác tiếp quản và khôi phục yêu cầu `admin`
hoặc `service_role`. Thông tin xác thực dịch vụ chỉ cấp quyền cho các phương thức cho phép nó.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Tích hợp Kubernetes.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `listPods({namespace?, labelSelector?})` | Liệt kê các pod |
| `getPod({name, namespace?})` | Một pod |
| `deletePod({name, namespace?})` | Xóa pod |
| `getPodLogs({name, namespace?, tail?})` | Theo dõi phần cuối log |
| `listDeployments({namespace?})` | Liệt kê các deployment |
| `scaleDeployment({name, replicas, namespace?})` | Mở rộng/thu hẹp quy mô |
| `restartDeployment({name, namespace?})` | Khởi động lại cuốn chiếu |
| `listServices({namespace?})` | Liệt kê các dịch vụ |
| `execInPod({pod, command, namespace?})` | Chạy lệnh trong pod |

Được điều khiển bởi `omnitron k8s ...`. Mọi phương thức đều yêu cầu `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Truy vấn + truyền phát log.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc log |
| `getLogStats()` | Thống kê dung lượng + xoay vòng log theo từng ứng dụng |
| `getIngestionStats()` | Tổng số đã nạp / bị loại bỏ và độ sâu bộ đệm |
| `streamLogs({app?, level?, search?, tail?, since?})` | `tail` mục cuối cùng, cũ nhất trước (mặc định 100) |

`omnitron logs` gọi `queryLogs` hoặc `streamLogs`. Lưu ý rằng
bộ lọc toàn văn là `search`, không phải `grep`, và `streamLogs` là một
lệnh thăm dò (poll) — nó trả về một trang kết thúc tại thời điểm hiện tại, không giữ
kết nối đăng ký mở liên tục.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Sử dụng `OmnitronNodes` để kiểm tra một máy đã đăng ký, xem lịch sử trạng thái hoạt động hoặc quản lý phần mềm của máy đó. Xem [Triển khai và khôi phục Linux](./cluster.md#linux-system-delivery) để biết thứ tự các thao tác.

| Nhóm phương thức | Phương thức |
| ---------------- | ----------- |
| Danh mục | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kiểm tra | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Lịch sử | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Khác | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon từ xa | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh và đo lường từ xa | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Sửa chữa lịch sử (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Thao tác gói (bundle) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Diễn tập gửi cảnh báo](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Khôi phục giai đoạn thụ động | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Phân phối và kích hoạt hệ thống | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Nâng cấp | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Triển khai backend được quản lý | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Bao gồm cơ chế thanh thời gian hoạt động (uptime-bar) mà ứng dụng web sử dụng để vẽ
các thanh trạng thái sẵn sàng màu xanh lá/vàng/đỏ.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Tự động hóa Xec và shell, được dùng chung bởi Console, CLI và MCP cục bộ. Từ Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` và các ID lượt chạy ổn định do bên gọi tạo ra dùng chung một hợp đồng thực thi bền vững. Tất cả các phương thức đều yêu cầu `admin`; một phiên người dùng được xác thực lại tại ranh giới dịch vụ. Các thao tác thay đổi trạng thái phải ghi lại ý định kiểm toán trước khi có hiệu lực.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `createPipeline(definition)` | Định nghĩa một pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Thay thế có điều kiện định nghĩa đã được rà soát, giữ nguyên ID và lịch sử chạy của nó |
| `getPipeline({id})` | Đọc một pipeline, phiên bản sửa đổi (revision) và khả năng cập nhật có điều kiện của nó |
| `listPipelines()` | Liệt kê tất cả các định nghĩa đã đăng ký |
| `listWorkspace({project, stack?, limit?})` | Trả về các định nghĩa và tóm tắt lượt chạy lịch sử cho không gian làm việc được chọn. Các định nghĩa sử dụng mục tiêu hiện tại của chúng còn các lượt chạy sử dụng mục tiêu được ghi nhận lúc tiếp nhận. |
| `deletePipeline({id})` | Xóa một pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Lưu bền vững một yêu cầu ổn định mà không thực thi nó |
| `startRun({runId, expectedDigest, params?})` | Nhận thực thi yêu cầu đã rà soát một lần, hoặc khôi phục biên nhận hiện có của nó |
| `resumeRun({runId, expectedDigest, params?})` | Tiếp tục điểm kiểm tra đã rà soát, bảo toàn phần việc đã hoàn thành và chặn các tác động chưa chắc chắn |
| `reconcileRun({runId})` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối chạy mới, giữ nguyên trạng thái hội tụ mục tiêu hoặc kết quả chưa xác định |
| `executePipeline({runId, id, expectedRevision, params?})` | Chuẩn bị và bắt đầu thông qua cùng một hợp đồng ID lượt chạy ổn định |
| `cancelRun({runId})` | Yêu cầu hủy và chờ quá trình thực thi thuộc quyền sở hữu |
| `getRunStatus({runId})` | Một lượt chạy kèm đầu ra theo từng bước có giới hạn và thông tin chẩn đoán |
| `listRuns({pipelineId?, limit?})` | Tóm tắt lịch sử có giới hạn; loại trừ đầu ra của bước và các tham số |

Xem [Tự động hóa Xec](./automation.md) để biết giới hạn thực thi, rà soát phiên bản sửa đổi, hủy bỏ và khôi phục lỗi. Một bước `kind: "release"` mang một `PipelineReleaseTarget`: project, stack, app đã đăng ký, danh tính tạo tác nguồn và điểm vào đã biên dịch tương đối theo gói. Chủ sở hữu thường trú đã xác minh cung cấp tệp thực thi. Các bản ghi `PipelineReleaseExecution` theo từng lần thử giữ bằng chứng cài đặt và chủ sở hữu quan sát được tách biệt khỏi định nghĩa đã lưu. Xem [các bước phát hành được ghim](./automation.md#execute-a-pinned-release). Một tiến trình con không phải là sandbox cho mã tác nhân không đáng tin cậy.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` chỉ dành cho quản trị viên (admin): phương thức này thu thập các khai báo bootstrap trong các tiến trình con có giới hạn và lưu trữ snapshot thành công gần nhất. Nó trả về `refreshed` và các `failures` theo từng ứng dụng, đồng thời giữ lại metadata trước đó nếu thất bại. Các phương thức phía viewer gồm `getTopology` và `getTopologyWorkspace` báo cáo nguồn khai báo, thời điểm thu thập và các cảnh báo về độ bao phủ mà không import mã bootstrap. Xem [độ bao phủ khai báo](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` là một thao tác tường minh phía viewer. Phương thức này so sánh mã băm và số byte của các gói lưu trữ được giữ lại với danh mục bản phát hành (release catalog), báo cáo các entry point đã cài đặt bị chỉnh sửa và metadata build của framework, và không bao giờ tạo biên nhận khởi chạy. Phương thức tương ứng trên node, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, chấp nhận các khóa kiểm kê chủ sở hữu chuẩn (canonical owner inventory keys) và cho phép người đọc là con người cùng các danh tính dịch vụ cụm đã xác thực. Cả hai đều chỉ đọc, có giới hạn và không nằm trong quá trình thăm dò trạng thái (status polling). Xem [bằng chứng phát hành](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` là một thao tác phía viewer. Phương thức này trả về các kiểm tra điều kiện tiên quyết có gắn dấu thời gian, các thay đổi dự kiến và phạm vi chưa được xác minh rõ ràng mà không cấp phát tài nguyên hay import các bootstrap của ứng dụng. Tên cấu hình được import sẽ phân giải về cùng phạm vi runtime như Start; báo cáo giữ nguyên tên project và tên stack công khai. Các luồng đọc đồng thời dùng chung một phiên kiểm tra đang chạy. Xem [mức độ sẵn sàng trước khi khởi chạy](./console.md#stacks).

Sổ đăng ký project và stack cung cấp các kiểm tra bản phát hành, thao tác tài khoản, quyền sở hữu hạ tầng và biên nhận vòng đời theo từng node.

| Danh mục phương thức | Các phương thức |
| --------------- | ------- |
| Dự án | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Ứng dụng dự án và topology | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Không gian làm việc mục tiêu | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Kiểm kê stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Vòng đời | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Quyền sở hữu hạ tầng | `refreshInfrastructureOwnership`, `revalidateStack`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Cấu hình máy chủ | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Tài khoản stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Dừng và tiếp tục trên node nhận | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Định tuyến và bàn giao trên node nhận | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Phân bổ vị trí | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Chuẩn bị bản phát hành | `prepareRemoteReleaseSource`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Di trú và khôi phục | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Triển khai | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`updateProject({ name, path })` thay đổi vị trí đã đăng ký trong khi vẫn giữ nguyên tên project, lịch sử đăng ký, cài đặt các stack được bật và namespace của không gian làm việc. Tên gốc thư mục (basename) không phải là yêu cầu đổi tên. Hãy dừng các stack đang chạy hoặc đang khởi động trước khi di chuyển một project sang thư mục phát hành khác. Cấu hình sẽ được nạp lại từ đường dẫn mới ở lần khởi động tiếp theo. Một đường dẫn bị từ chối sẽ giữ nguyên thông tin đăng ký như cũ. Hãy sử dụng thư mục phát hành bất biến (immutable) cho các bản cập nhật; nếu không, symlink `current` có thể thay đổi sẽ khiến định nghĩa tiến trình và danh tính gói đã cài đặt không khớp nhau.

Vai trò (Roles): tất cả thao tác đọc (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) yêu cầu quyền `viewer`; `startStack`, `stopStack` và `resumeInstalledStack` yêu cầu quyền `operator`; các thao tác CRUD đối với project (`addProject`, `updateProject`, `removeProject`) và stack (`createStack`, `deleteStack`) yêu cầu quyền `admin`. Các thao tác thay đổi trạng thái mục tiêu (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) cũng yêu cầu quyền `admin`. Chúng lưu trữ ý định mục tiêu, không phải cấu hình triển khai có thể thực thi. Xem [hợp đồng không gian làm việc](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` và `stopStack({ project, stack, review?, keepInfrastructure? })` dùng chung một chế độ boolean nghiêm ngặt. Nếu bỏ qua hoặc đặt là `false`, các container của stack sẽ bị xóa sau khi ứng dụng dừng; nếu đặt là `true`, chúng và quyền sở hữu của chúng sẽ được giữ lại. Chuỗi, số và `null` đều không hợp lệ. Chế độ này là một phần của bản tóm tắt rà soát (review digest), kế hoạch node và giấy phép cụm có chữ ký; việc thay đổi nó sẽ làm mất hiệu lực của bản rà soát. Biên nhận giữ lại đã xác nhận sẽ ghi nhận `keepInfrastructure: true`, `keptContainers` và một danh sách `removedContainers` rỗng. Trường công khai `stopOperation.keepInfrastructure` duy trì chế độ đã chọn xuyên suốt các lần tải lại trang và backend. Việc giữ lại sẽ bảo toàn lựa chọn bản phát hành nhưng vô hiệu hóa tự động khởi động ứng dụng, tương tự như dừng hoàn toàn. Điều này không tạo thêm luồng thực thi chỉ dành cho quản trị viên hay cấp quyền thay đổi dữ liệu cho viewer.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD bí mật (secret) được mã hóa.

| Phương thức | Tác dụng |
| ------ | ------ |
| `get({key})` | Giải mã và đọc một khóa |
| `set({key, value})` | Mã hóa và lưu trữ |
| `delete({key})` | Xóa |
| `list()` | Liệt kê các khóa (ẩn giá trị) |

Luôn bị giới hạn bởi vai trò `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Đồng bộ hóa trạng thái giữa các daemon (service-to-service, dùng trong chế độ cluster).

| Phương thức | Tác dụng |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Kéo dữ liệu đồng bộ đang chờ |
| `issueAlertDrill()` | Xếp hàng một sự cố kiểm thử có đánh dấu trên worker cho controller đã xác thực |
| `inspectAlertDrill(ticket)` | Đọc bằng chứng trên worker cho ticket gốc. Cả hai phương thức diễn tập đều yêu cầu `service_role`. |
| `ackDrained({ids})` | Xác nhận những gì bên gọi đã tiếp nhận bền vững |
| `getSyncStatus()` | Trạng thái đồng bộ hiện tại |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Đọc một trang giới hạn các metric lịch sử còn lưu lại; yêu cầu admin hoặc danh tính dịch vụ |
| `acknowledgeReconciliation({proofs})` | Đối soát bằng chứng còn lưu lại với các bằng chứng cơ sở dữ liệu gắn với payload (chỉ dành cho danh tính dịch vụ) |

`drainBuffer` và `readUnverifiedMetrics` chấp nhận quản trị viên và các máy đã xác thực. Chỉ `service_role` mới có thể xác nhận một lô đã rút (drained batch) hoặc đối soát bằng chứng lịch sử. Quản trị viên kiểm tra và sửa chữa các bản ghi thông qua `OmnitronNodes.reconcileNodeMetrics` trên controller. Kiểm tra là hành vi mặc định. Truyền `restore: true` để sửa chữa. Controller gắn mỗi lô với kết nối node đã xác thực của nó. Tất cả các vai trò đọc trên Console và máy đã xác thực đều có thể gọi `getSyncStatus`.

Quá trình nhân bản (replication) ở môi trường production sử dụng kết nối mesh đã xác thực của master để kéo các lô `drainBuffer` từ từng slave. Master tiếp nhận một lô trước khi gọi `ackDrained`; các mục đang chờ vẫn sẵn sàng để thử lại cho đến khi được xác nhận. Các mục bị từ chối vẫn ở trạng thái chờ. Các mục bị loại bỏ vĩnh viễn được ghi log dưới dạng lỗi và được xác nhận tường minh.

Hãy kiểm tra các mục đang chờ, lần xác nhận gần nhất, khả năng kết nối tới node và log mesh khi chẩn đoán nhân bản. Một chỉ số không khả dụng mang nghĩa là chưa xác định, không phải hàng đợi tồn đọng rỗng.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Kiểm kê máy chủ.

| Phương thức | Tác dụng |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | CPU, bộ nhớ, các điểm gắn (mount), giao diện mạng ngoài, container của máy chủ và daemon đang chạy. Lần đọc mới (`fresh`) sẽ chờ một đợt thu thập dùng chung khi snapshot trong cache đã cũ. |

Ứng dụng web sử dụng phương thức này cho thẻ thông tin máy chủ.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` trả về thống kê chuyển tiếp (relay) cho các bên đọc được ủy quyền và các máy ngang hàng (peer) trên master. Các worker sử dụng giao thức `OmnitronSync` đã xác thực để nhân bản log và metric. Controller xác nhận dữ liệu đã commit. Xem [bằng chứng nhân bản](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Các controller, worker và daemon độc lập báo cáo sự tham gia của chúng. Một controller đã đăng ký còn báo cáo thêm lease PostgreSQL của mình.

| Phương thức | Tác dụng |
| --- | --- |
| `getClusterState()` | Thẩm quyền, lý do, epoch bền vững, độ mới của lease, leader quan sát được và số lượng peer |
| `stepDown()` | Hạ cấp cục bộ và giải phóng epoch của controller này |
| `isLeader()` | Liệu node này có đang nắm giữ một lease mới đã được xác nhận hay không |

Tất cả thao tác đọc yêu cầu viewer/operator/admin hoặc một danh tính dịch vụ control-plane. Thao tác step-down yêu cầu quyền quản trị viên. Các phương thức bỏ phiếu và heartbeat ẩn danh trước đây đã bị loại bỏ. Việc quan sát thấy một lease không phải là cơ chế rào chắn (fence) cho các tác động từ xa; xem [điều phối cụm](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Thu thập + truy vấn trace phân tán.

| Phương thức | Tác dụng |
| ------ | ------ |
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
| `admin`     | chỉ `admin`                        | Thực thi tùy ý, tự động hóa, SSH, tắt hệ thống, bí mật, thay đổi vai trò |
| anonymous   | bất kỳ ai có quyền truy cập socket | `ping` và các endpoint đăng nhập/phiên công khai |

Các phương thức trên cùng một dịch vụ có thể có yêu cầu vai trò khác nhau:
- `OmnitronAuth.signIn` là ẩn danh (anonymous);
  `OmnitronAuth.getActiveSessions` yêu cầu bất kỳ bên gọi nào đã xác thực
  (`@Public({ auth: true })`), thao tác trên chính danh tính của bên gọi
  — không giới hạn riêng cho admin.
- `OmnitronProject.listProjects` dành cho viewer;
  `OmnitronProject.startStack` dành cho operator; `OmnitronProject.deleteStack`
  dành cho admin.

## Truy vấn dịch vụ từ mã của bạn {#querying-a-service-from-your-code}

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
(`tcp://server:9700`).

## Các mẫu cần tránh {#anti-patterns}

- **Gọi các phương thức thay đổi trạng thái qua mặt phẳng TCP công khai mà không có RBAC.** Các phương thức cấp operator làm thay đổi trạng thái ứng dụng — chỉ mở ra sau lớp xác thực phù hợp.
- **Các lệnh gọi chạy lâu trên RPC.** Một số phương thức (triển khai, khôi phục bản sao lưu) có thể chạy trong nhiều phút — hãy ưu tiên mô hình fire-and-forget (khởi chạy tác vụ; thăm dò trạng thái) thay vì giữ một kết nối RPC kéo dài.
- **Gửi telemetry chưa xác thực tới daemon.** Các worker được quản lý giữ lại các mục nhân bản trong outbox của chúng. Hãy giám sát quá trình phân phối thông qua node đã đăng ký và các biên nhận lưu trữ bền vững của nó.
- **Xem `OmnitronSync` như một API công khai.** Đây là hạ tầng kết nối nội bộ giữa các daemon (daemon-to-daemon plumbing). Cấu trúc có thể thay đổi giữa các bản phát hành mà không cần báo trước.

## Dịch vụ phát hành và kiểm toán {#release-and-audit-services}

`OmnitronRelease` cung cấp `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` và
`deployments`. Người vận hành có thể sử dụng `previewTests` để kiểm tra danh sách kiểm thử được chọn tại
bản sửa đổi dự án được yêu cầu trước khi bắt đầu bản dựng. Trạng thái thực thi bản dựng và tạo phẩm tách biệt với lịch sử
triển khai. Xem [Phát hành và xác minh](./releases.md) để biết quy trình làm việc.

`OmnitronAudit` cung cấp `available` và `list`, cả hai đều được giới hạn cho quản trị viên.
Hãy kiểm tra tính khả dụng trước khi diễn giải kết quả rỗng là bằng chứng cho thấy không có
thao tác nào diễn ra. Nhật ký kiểm toán ghi lại ai đã yêu cầu các thay đổi trên control-plane
và kết quả của chúng.

## Quản trị Console và SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Xem [Quyền truy cập Console](./access.md) để biết về giao dịch, kiểm toán và thu hồi quyền.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Xem [Không gian làm việc SSH](./terminal.md) để biết về quyền sở hữu, xác minh máy chủ và I/O nhị phân có giới hạn. Cả hai dịch vụ đều được đăng ký trên một master; chúng không phải là các API quản lý người dùng ứng dụng.


## Dịch vụ không gian làm việc tệp {#file-workspace-services}

| Tệp | ID dịch vụ | Phương thức | Giới hạn vai trò |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | quản trị viên + phiên người dùng trực tiếp / CLI cục bộ đáng tin cậy |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | danh tính dịch vụ mesh đã xác thực |

`OmnitronFiles` là API quản trị viên chỉ có trên master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Mỗi lệnh gọi đều xác thực lại thẩm quyền của người dùng thực; các thao tác thay đổi dữ liệu và đọc nội dung đều yêu cầu mục đích kiểm toán.

`OmnitronFileNode.invoke` chạy trên mỗi node và chỉ chấp nhận giao thức tệp định kiểu v1 đối với các peer dịch vụ control-plane đã xác thực. Nó triển khai quyền truy cập cấp hệ điều hành, staging riêng tư và biên nhận ghi bền vững. Đây không phải là proxy RPC cho trình duyệt hay ứng dụng. Xem [Không gian làm việc tệp](./files.md).


Các thao tác dừng, tiếp tục, định tuyến và bàn giao phía bên nhận trong `OmnitronProject` chỉ chấp nhận thông tin xác thực máy đã được xác thực.
`stopStack` và `resumeInstalledStack` điều phối chúng thay mặt cho người vận hành.
Các node xác minh quyền sở hữu và điều kiện tiếp nhận trước khi áp dụng hiệu lực. Các biên nhận bền vững của chúng
luôn sẵn sàng cho controller sau khi kết nối truyền tải bị gián đoạn.

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — dịch vụ `OmnitronDaemon` + mô hình xác thực
- [Kiến trúc](./architecture.md) — nơi các dịch vụ này hoạt động
- [CLI](./cli.md) — hầu hết các lệnh ánh xạ trực tiếp tới một phương thức ở đây
- [Console](./console.md) — ứng dụng web sử dụng cùng các dịch vụ này
