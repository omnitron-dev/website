---
sidebar_position: 9
id: "vi/omnitron/cluster"
slug: "/vi/docs/omnitron/cluster"
title: "Cụm + Đội node (Cluster + Fleet)"
description: "Omnitron đa node — bầu chọn leader, nhân bản trạng thái và vận hành đội node."
locale: "vi"
canonicalId: "omnitron/cluster"
canonicalSha256: "75f3a77753550f1c"
---

# Cụm + đội node {#cluster-fleet}

Khi bạn chạy Omnitron trên nhiều hơn một node, có hai hệ thống con
điều phối chúng: **cluster** (bầu chọn leader, tính nhất quán của
control-plane) và **fleet** (danh mục node, truy vấn liên node).

Trang này trình bày cả hai thành phần. Người vận hành đơn node có thể
bỏ qua — không thành phần nào trong số này hoạt động nếu không có
`cluster.enabled: true` hoặc các fleet node được đăng ký.

Đã xác minh đối chiếu với `apps/omnitron/src/cluster/` và
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Để có phần giới thiệu trực quan về owner, guardian, cấu trúc liên kết node và các thuật ngữ
Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Hai vai trò, hai lớp {#two-roles-two-layers}

| Lớp | Khái niệm | Service id |
| --- | --------- | ---------- |
| Cluster | Leader / follower trong một tập hợp nhỏ các daemon | `OmnitronCluster` |
| Fleet | Danh mục node, các tác vụ fleet liên node | `OmnitronFleet`, `OmnitronNodes` |
| Đồng bộ trạng thái | Nhân bản theo lô giữa daemon với daemon | `OmnitronSync` |

Một daemon ở `role: master` đóng vai trò là control plane. Một daemon ở
`role: slave` chạy độc lập và đồng bộ ngược về master qua
`OmnitronSync`. Cơ chế điều phối cluster tùy chọn quan sát bên đang nắm giữ lease cơ sở dữ liệu hiện tại thông qua
`OmnitronCluster`; cơ chế này không tự động chuyển giao quyền sở hữu ứng dụng.

## Khi nào dùng thành phần nào {#when-to-use-what}

| Cấu hình | Sử dụng |
| -------- | ------- |
| Một máy đơn, không cần HA | Không dùng cả hai — mặc định `role: master`, không có cluster |
| Nhiều máy, không có khái niệm leader (mỗi daemon độc lập) | Fleet — đăng ký các node, truy vấn xuyên suốt giữa chúng |
| Nhiều controller cần quan sát quyền hạn dùng chung | Điều phối lease PostgreSQL tùy chọn; các tác động bên ngoài vẫn yêu cầu fencing phía bên nhận |
| Đa vùng với các edge độc lập đồng bộ về một master trung tâm | Fleet + mô hình vai trò master-slave (không cần cluster) |

## Điều phối lấy PostgreSQL làm nguồn thẩm quyền {#postgresql-authoritative-coordination}

`LeaderElection` hiện sử dụng provider tùy chọn
`@omnitron-dev/titan-database/coordination`. Một hàng trong
`titan_database_leases` ghi lại danh tính controller, một incarnation mới
cho mỗi vòng đời tiến trình, một epoch thập phân bền vững và thời điểm hết hạn được đo bởi PostgreSQL.
Migration `016_cluster_lease` tạo bảng này thông qua lớp facade migration của Omnitron.
Provider không tạo bảng trong quá trình khởi động.

Cơ chế này thay thế cho bản triển khai bầu chọn ngang hàng trước đây. `requestVote` và
`leaderHeartbeat` không còn là các phương thức RPC nữa. Bên gọi từ xa không thể tự tuyên bố mình
là leader, thay đổi term hoặc ngăn chặn quá trình bầu chọn. Tất cả các phương thức RPC cluster còn lại
đều yêu cầu quyền hạn đã được xác thực.

Việc giành và gia hạn lease được commit đồng bộ. Các bên cạnh tranh được tuần tự hóa thông qua
cùng một hàng trong cơ sở dữ liệu; việc giải phóng lease sẽ giữ lại epoch thay vì xóa đi.
Chủ sở hữu mới nhận một epoch cao hơn. Một quyền cấp phát đã hết hạn không thể gia hạn được nữa, và chủ sở hữu cũ
không thể giải phóng lease của bên kế nhiệm. Các chuỗi thập phân bảo toàn giá trị epoch vượt quá
phạm vi số nguyên an toàn của JavaScript.

PostgreSQL cung cấp [thao tác chèn nhận biết xung đột](https://www.postgresql.org/docs/current/sql-insert.html),
[khóa cấp hàng](https://www.postgresql.org/docs/current/explicit-locking.html) và
[đồng hồ cơ sở dữ liệu](https://www.postgresql.org/docs/current/functions-datetime.html).
Tất cả các bên cạnh tranh phải dùng chung một cơ sở dữ liệu có quyền ghi. Chính sách khôi phục/chuyển đổi dự phòng của nó
phải bảo toàn các epoch đã commit. Đây là cơ chế điều phối dựa trên cơ sở dữ liệu, không phải một
Raft quorum độc lập hay một nhật ký lệnh Omnitron được nhân bản.

### Thẩm quyền và fencing tác động {#authority-and-effect-fencing}

Một worker chỉ tiếp nhận yêu cầu dừng stack được quản lý sau khi xác minh chữ ký Ed25519 của
controller và đọc lease hiện tại trên node chính PostgreSQL có quyền ghi.
Kế hoạch đã ký ràng buộc cluster và node đã đăng ký tham gia, project và stack nguồn, owner
revision, các thế hệ ứng dụng, container ID bất biến và thời điểm hết hạn. Worker
ghi nhớ epoch cao nhất đã chấp nhận trong trạng thái bền vững của mình. Nó kiểm tra lại thẩm quyền
giữa các bước tắt ứng dụng, thu hồi hạ tầng và xóa container.
Việc mất lease có thể để lại trạng thái dừng dang dở. Hãy kiểm tra kết quả trên từng node và lấy một kế hoạch
mới từ leader hiện tại trước khi tiếp tục. Công việc đã được tiếp nhận trước khi chuyển giao vẫn có thể
hoàn tất. Một node không thể kết nối sẽ giữ nguyên trạng thái chưa xác nhận.

Sử dụng `PostgresLeaseStore.withLease` cho các tác động nằm trong cùng một giao dịch PostgreSQL.
Giao thức phía bên nhận hỗ trợ `stack.stop` và `stack.resume-installed`.
Quá trình khôi phục ràng buộc lần dừng node gần nhất, các thế hệ ứng dụng, bản phát hành được giữ lại, cấu hình
khởi chạy và vị trí đặt vào một thao tác được ký mới. Mỗi node kiểm tra lease đang hoạt động
trước khi mở owner và trước khi điều phối từng lượt khởi chạy. Một lượt khởi chạy đã được tiếp nhận có thể
hoàn tất xuyên qua quá trình chuyển giao quyền leader. Các lượt khởi chạy sau đó yêu cầu thẩm quyền
hiện hành. Một kế hoạch khôi phục có cửa sổ tiếp nhận trong năm phút. Các triển khai mới và việc cấp phát hạ tầng cần các adapter bên nhận
riêng biệt. Xem [Khôi phục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications). Chuyển đổi dự phòng có trạng thái
cần thêm một cơ chế fence được thực thi bởi dịch vụ dữ liệu. Xem [các cổng bàn giao](./release-readiness.md).

Controller giới hạn tính tươi mới cục bộ tính từ **trước** khi gửi yêu cầu cơ sở dữ liệu, sử dụng
thời gian đơn điệu và cơ chế bảo vệ hết hạn theo đồng hồ thực đề phòng máy chủ bị tạm ngưng (đồng thời kiểm tra
`NodeLease.authorizeRenewal` trước khi gia hạn lease). Một phản hồi đến muộn
không thể bắt đầu một vòng đời đầy đủ mới. Lỗi cơ sở dữ liệu, mất gia hạn hoặc xác nhận hết hạn
sẽ biến controller thành follower. Các yêu cầu đang chờ xử lý không thể khôi phục quyền của nó
sau khi tắt máy hoặc sau khi người vận hành yêu cầu step-down.

### Đăng ký tham gia controller hoặc worker {#enroll-a-controller-or-worker}

Áp dụng migration `016_cluster_lease` của Omnitron vào cơ sở dữ liệu thẩm quyền dùng chung.
Cấu hình môi trường dịch vụ daemon với `OMNITRON_CLUSTER_DATABASE_URL`.
Cấp cho các controller quyền `SELECT`, `INSERT` và `UPDATE` trên `titan_database_leases`.
Các worker chỉ cần `SELECT`. Kết nối từ xa yêu cầu `sslmode=verify-full`.
Sử dụng chính sách chuyển đổi dự phòng cơ sở dữ liệu bảo toàn các thao tác ghi lease đã được xác nhận.

Thiết lập các trường sau trong tệp `$OMNITRON_HOME/config.json` riêng của instance.
Sử dụng cùng một cluster ID trên tất cả các thành viên tham gia và một recipient ID duy nhất, ổn định cho mỗi
bản cài đặt. Ghim `nodeId` tương ứng của từng đích vào cấu trúc liên kết stack của nó. Địa chỉ của một node
có thể thay đổi độc lập với danh tính đã chấp nhận cấp phát.

```json
{
  "cluster": {
    "enabled": true,
    "clusterId": "west",
    "recipientId": "edge-01",
    "discovery": "postgres",
    "leaseTtlMs": 15000,
    "heartbeatInterval": 2000
  }
}
```

Hai trường thời gian là tùy chọn. Mỗi lease phải bao phủ ít nhất ba chu kỳ heartbeat.
Các controller cũng cần một danh tính fleet cục bộ để bầu chọn. Trạng thái đăng ký tham gia bền vững của
worker sẽ từ chối khi thiếu cấu hình hoặc có danh tính khác khi khởi động lại.
Các fleet một controller thông thường có thể dùng chế độ tắt mặc định.

## Dịch vụ RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Phương thức | Xác thực | Tác dụng |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin hoặc dịch vụ control-plane | Cơ chế điều phối, lý do thẩm quyền, epoch, leader quan sát được và độ tươi mới của lease |
| `stepDown()` | quản trị viên | Tự giáng cấp cục bộ, giải phóng epoch này và chờ một khoảng thời gian lease trước khi cạnh tranh lại |
| `isLeader()` | viewer/operator/admin hoặc dịch vụ control-plane | Liệu controller này hiện có quyền cấp phát còn mới đã được xác nhận hay không |

```bash
omnitron cluster status
omnitron cluster step-down
```

Trạng thái bao gồm `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` và
các thao tác phía bên nhận được backend này hỗ trợ trong `fencedOperations`.
Sử dụng `omnitron --json cluster status` trong tự động hóa. `participant` phân biệt giữa
controller, worker đã đăng ký tham gia và daemon độc lập. Các worker báo cáo danh tính đã đăng ký
của chúng. Một node ngang hàng cũ không có dịch vụ chẩn đoán sẽ trả về trạng thái tham gia không xác định
và mã thoát CLI khác 0. Bước kiểm tra trước khôi phục kiểm tra riêng năng lực của process owner
và các bằng chứng được giữ lại.
`term` là một chuỗi epoch thập phân, hoặc `null` khi chưa quan sát thấy thẩm quyền nào.
Một quan sát đã hết hạn không có `leaderId`. Trường `votedFor` trước đây đã bị loại bỏ.
CLI báo cáo cùng thông tin thẩm quyền và các lý do như được trả về cho phần chẩn đoán node trên Console.

Nếu không thể xác nhận việc giải phóng lease, thao tác step-down sẽ báo lỗi; controller cục bộ
vẫn ở trạng thái bị giáng cấp và lease trong cơ sở dữ liệu sẽ hết hạn như bình thường. Nó không bao giờ
khẳng định rằng một controller khác đã tiếp quản. Việc tắt tiến trình cũng
làm mất hiệu lực các kết quả giành/gia hạn lease đang chờ xử lý trước khi giải phóng thẩm quyền.

### Ranh giới nâng cấp {#upgrade-boundary}

Chuẩn bị phần mở rộng schema mang tính bổ sung và giữ lại một bản tạo phẩm rollback đã xác minh
trước khi thay thế backend. Các tiến trình master/slave hiện có không cần bật
điều phối cluster. Không trộn lẫn các controller bầu chọn ngang hàng cũ và các lease controller
trong cùng một control plane đang bật: hãy tắt cơ chế bầu chọn cũ trên tất cả các thành viên
tham gia trước khi đưa chế độ điều phối mới vào hoạt động. Riêng thay đổi này
không tự chuyển các workload đang chạy cũng như không chứng minh rằng việc chuyển đổi dự phòng có trạng thái là an toàn.

## Đồng bộ cấu hình — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon tạo một trình theo dõi mã băm cấu hình khi khởi động cluster thành công trên một controller.
Trình theo dõi cung cấp các hàm trợ giúp so sánh và đồng bộ hóa. Việc tự động phân phối
các tệp ecosystem giữa các controller không được gắn vào quá trình khởi động daemon. Hãy cấp phát
độc lập các bản khai báo đã được rà soát trên từng controller.

## Dịch vụ RPC `OmnitronFleet` — danh mục node {#omnitronfleet-rpc-service--node-inventory}

Khác biệt với cluster. Một fleet là bất kỳ tập hợp các node đã đăng ký nào;
chúng không cần bầu chọn leader.

| Phương thức | Xác thực | Tác dụng |
| ----------- | -------- | -------- |
| `listNodes()` | viewer | Tất cả các fleet node đã đăng ký |
| `getNode({nodeId})` | viewer | Một node theo id |
| `getSummary()` | viewer | Tổng hợp trạng thái sức khỏe, số lượng |
| `registerNode(registration)` | operator | Thêm một node vào fleet |
| `removeNode({nodeId})` | operator | Xóa |
| `setRole({nodeId, role})` | operator | Nâng cấp / giáng cấp |
| `drainNode({nodeId})` | operator | Đặt tạm giữ phân bổ lên endpoint (`{ success, drainRevision }`); các tiến trình đang chạy vẫn hoạt động |
| `resumeNode({nodeId, drainRevision})` | operator | Gỡ tạm giữ phân bổ khi heartbeat của node còn mới (`<= 30s`) và `drainRevision` khớp |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Gỡ tạm giữ phân bổ trên một node ngoại tuyến và đánh dấu node đó là ngoại tuyến |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:             string;
  hostname:       string;
  address:        string;
  port:           number;
  role:           'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:         'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat:  string | null;
  heartbeatFresh: boolean;
  drainRevision:  string | null;
  metadata:       Record<string, unknown> | null;
  apps?:          string[];
  createdAt:      string;
}
```

`FleetSummary` cũng báo cáo `drainingNodes` bên cạnh số lượng trực tuyến/ngoại tuyến. Thao tác drain đặt một lệnh tạm giữ tiếp nhận lên đúng endpoint đó (`host` không phân biệt hoa thường + `port`) để các lượt phân bổ mới bỏ qua nó trong khi các workload đang chạy vẫn trực tuyến cho đến khi được di chuyển hoặc dừng một cách tường minh.

### Trạng thái sống của fleet {#fleet-liveness}

Trình lập lịch của master tự cập nhật hàng đã đăng ký của chính nó theo chu kỳ kiểm tra sức khỏe đã cấu hình. Trạng thái sức khỏe và kết nối từ xa đến từ các lượt kiểm tra đối với các node đã đăng ký và các quan sát mesh đã xác thực. Một bên gọi không thể cập nhật trạng thái sống của một node bất kỳ chỉ bằng cách cung cấp ID của nó.

Ngưỡng phát hiện ngoại tuyến của fleet được điều khiển bởi
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(mặc định `90_000 ms`).

## `OmnitronNodes` — quản lý node mở rộng {#omnitronnodes--extended-node-management}

Dịch vụ fleet nắm giữ sổ đăng ký trạng thái thực; `OmnitronNodes` nắm giữ
**danh mục đã đăng ký** (các node được khai báo, thông tin xác thực SSH,
lịch sử sức khỏe). Chúng có phần giao nhau nhưng phục vụ các mục đích khác nhau.

Các nhóm phương thức chính:

- **Danh mục**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Kết nối**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Lịch sử**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Cấu hình kiểm tra**: `getCheckConfig`, `setCheckConfig`
  (thời gian chờ ping/SSH/omnitron).
- **Triển khai & đăng ký tham gia Linux (quản trị viên)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` cùng với các thao tác bàn giao,
  xem trước, chuyển tiếp và cặp người dùng (tổng cộng 56 phương thức công khai).

### Thanh thời gian hoạt động {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` trả về
lịch sử sức khỏe được gom nhóm thành các phân đoạn thời gian. Ứng dụng web dùng
dữ liệu này cho các thanh trạng thái khả dụng màu xanh lá/vàng/đỏ.

| Tham số | Mặc định (phương thức RPC) |
| ------- | -------------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 phút mỗi nhóm) |

Mỗi nhóm báo cáo thời gian hoạt động ping / omnitron dưới dạng tỷ lệ
`0.0–1.0`. (Worker giám sát sức khỏe của daemon lưu giữ một cửa sổ
thời gian dài hơn — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — nhưng các tham số đó quản lý việc lưu trữ kết quả kiểm tra, chứ không phải
cửa sổ mặc định của phương thức này.)

## Đồng bộ trạng thái — dịch vụ `OmnitronSync` {#state-sync--omnitronsync-service}

Cơ chế sao chép master-slave. Các slave thu thập cục bộ các chỉ số, nhật ký, vết thực thi (trace) và sự kiện cảnh báo. Master kéo theo từng lô qua kết nối Netron đã xác thực mỗi 15 giây, nạp (ingest) chúng, rồi xác nhận (acknowledge) các ID đã chấp nhận, trùng lặp hoặc bị loại bỏ tường minh. Các mục thất bại vẫn ở trạng thái chờ xử lý (pending).

| Phương thức | Tác dụng |
| ----------- | -------- |
| `drainBuffer({limit?})` | Phía slave: kéo dữ liệu đang chờ xử lý mà không cần đợi đồng bộ định kỳ |
| `ackDrained({ids, receipt?})` | Giải phóng các ID một cách nguyên tử (atomic) và ghi nhận kết quả đã commit, đã loại bỏ hoặc chưa được xác minh của chúng |
| `getSyncStatus()` | Kích thước byte/tuổi hàng đợi đo được, lịch sử biên nhận bền vững, tiến trình liên tục và các mất mát đã ghi nhận |

Đối với lịch sử được giữ lại, hãy dùng `readUnverifiedMetrics` và `acknowledgeReconciliation` thông qua [đối soát từ bộ điều khiển](#reconcile-historical-metric-receipts).
Các phương thức chỉ dành cho máy `issueAlertDrill` và `inspectAlertDrill` cung cấp phía worker của [diễn tập gửi cảnh báo](./observability.md#alert-drill).

### Thông tin xác thực kết nối {#connection-credentials}

Đối với các node đã đăng ký, bộ điều khiển (controller) luôn mở một đường hầm SSH Xec tới daemon và chỉ trình bày bearer token của mình cho trình lắng nghe loopback dạng số. Một cổng TCP công khai có thể kết nối tới chỉ cho phép thực hiện thăm dò trạng thái sống (liveness probe). Trình quay số mesh tích hợp sẵn tạo một thông tin xác thực `service_role` có thời hạn năm phút cho mỗi node. Nó gia hạn thông tin xác thực đó trên cùng một peer Netron 30 giây trước khi hết hạn, gộp chung các lệnh gọi đồng thời và các lượt đọc heartbeat. Đường hầm SSH và các tác vụ đang chạy vẫn giữ nguyên. Node kiểm tra độc lập danh tính đã ký và thời hạn của nó trên mỗi lần gọi.

Quá trình gia hạn thông tin xác thực có giới hạn thời gian là mười giây. Nếu thất bại, tác vụ đang chờ sẽ bị chặn không được gửi đi và kết nối lại bằng một thông tin xác thực mới; nó không phát lại (replay) một thao tác thay đổi trạng thái của ứng dụng. Chữ ký bị từ chối sẽ xóa khóa bí mật ký của node đã lưu đệm, trong khi lỗi quá thời gian tầng truyền tải (transport timeout) không kết luận rằng khóa bí mật bị sai. Trạng thái mesh phơi bày `credentialExpiresAt`, `credentialRefreshedAt` và `lastCredentialError`, không kèm dữ liệu bí mật của thông tin xác thực. CLI và Console phân biệt giữa một danh tính đã hết hạn với một kết nối đã xác thực hoạt động bình thường.

Hãy cập nhật master trước các node khi áp dụng thời hạn token theo từng lệnh gọi: các master cũ hơn không thể gia hạn danh tính của một peer đã được tiếp nhận. Một trình quay số tùy chỉnh có thể cung cấp `refreshCredential` và `expiresAt`; các thông tin xác thực không thể gia hạn sẽ yêu cầu một kết nối mới sau khi hết hạn. Một kết nối thuần chưa xác thực có thể thăm dò trạng thái sống nhưng không thể sao chép dữ liệu.

Xác thực mesh yêu cầu daemon từ xa xác nhận một chủ thể (principal) `service_role` với thời hạn hữu hạn. Một lệnh ping chứng minh khả năng kết nối tới được. Việc đọc phiên bản phát hành để tiếp nhận (admission), thăm dò outbox và phát hành lệnh đều yêu cầu peer đã được xác thực. Nhiều ID node đã đăng ký cùng trỏ về một địa chỉ daemon sẽ khiến địa chỉ đó không khả dụng để điều khiển cho đến khi việc đăng ký trở nên rõ ràng, không nhập nhằng.

Quá trình triển khai stack sử dụng cùng host daemon đã đăng ký, cổng và ID node tùy chọn như mesh. Lỗi ở registry hoặc kho lưu trữ tin cậy (trust-store) sẽ dừng triển khai trước khi gửi lệnh qua SSH.

Đối với SSH bootstrap, hãy so sánh dấu vân tay (fingerprint) của host quan sát được với một bản sao đáng tin cậy độc lập trước khi phê duyệt. Hệ thống tự động hóa sử dụng khóa ghim (pin) đã đăng ký cho đúng host, cổng SSH và người dùng đó. Nếu không có pin, Xec yêu cầu một mục khớp sẵn có trong `known_hosts` của tài khoản bộ điều khiển. Một máy mới cần một quyết định tin cậy tường minh trước khi có thể nhận thông tin xác thực. [Kiểm tra và phê duyệt host key.](./terminal.md#verify-the-host-before-connecting)

### Cấu hình đồng bộ — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Được thiết kế cho mô hình sao chép **nhất quán cuối cùng (eventually consistent)**:
- Các slave đệm những danh mục dữ liệu đã bật trong SQLite WAL cục bộ với `synchronous=FULL`. Hạn mức byte được cấu hình có thể đẩy ra (evict) các mục chưa được gửi cũ nhất; những mất mát này đều được ghi nhận.
- Quá trình kéo từ master tiếp tục lại sau khi kết nối lại đã xác thực; các mục thất bại vẫn nằm trong bộ đệm.
- Thử lại kết nối sử dụng thuật toán lùi theo hàm mũ (exponential backoff); các tiến trình ứng dụng tiếp tục chạy độc lập.
- Các lô có tính bất biến khi lặp (idempotent) — an toàn khi thử lại.
- Giải quyết xung đột: dấu thời gian của master thắng đối với cấu hình; dữ liệu của slave là chỉ nối thêm (append-only).

### Luồng đồng bộ {#sync-flow}

```mermaid
sequenceDiagram
  participant Slave
  participant Buffer as Slave buffer
  participant Master

  loop continuously
    Slave->>Buffer: append metric/log/trace/alert
  end
  loop master heartbeat (15s default)
    Master->>Slave: drainBuffer({limit: 1000})
    Slave->>Buffer: read pending entries
    Slave-->>Master: batch (entries remain pending)
    Master->>Master: ingest with deduplication
    alt confirmed outcome
      Master->>Slave: ackDrained({ids, receipt})
      Slave->>Buffer: acknowledge confirmed IDs
    else failure
      Master->>Master: retain diagnostic cause<br/>retry later
    end
  end
```

Nếu master ngoại tuyến, các ứng dụng trên slave vẫn tiếp tục chạy độc lập. Cơ chế sao chép giữ lại dữ liệu tối đa theo hạn mức bộ đệm đã cấu hình. Khi master hoạt động trở lại, dữ liệu đang chờ xử lý được rút dần qua các lượt quét tiếp theo; trạng thái cũng lưu giữ bằng chứng về bất kỳ mất mát nào.

### Đọc riêng biệt kết nối, hàng tồn đọng và quá trình gửi {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` và trang chi tiết node trên Console sử dụng cùng một cách diễn giải thông qua điểm vào tương thích trình duyệt `@omnitron-dev/omnitron/sync-reading`:

```typescript
import {
  PULL_OVERDUE_MS,
  syncFinding,
  inSync,
  syncSeverity,
  syncWords,
  syncProgressWords,
  historyWords,
  meshReading,
} from '@omnitron-dev/omnitron/sync-reading';
import type { IMeshNodeStatus } from '@omnitron-dev/omnitron/dto/services';

export function summarizeNodeSync(mesh: IMeshNodeStatus) {
  const reading = meshReading(mesh);
  const finding = mesh.syncStatus ? syncFinding(mesh.syncStatus) : null;
  return {
    overdueMs: PULL_OVERDUE_MS, // 60_000 ms (four missed default 15s sweeps)
    connection: reading.connection,
    replication: reading.replication,
    healthy: finding ? inSync(finding) : false,
    severity: finding ? syncSeverity(finding) : 'warning',
    summary: finding ? syncWords(finding) : reading.replication,
    frontier: finding?.evidence ? syncProgressWords(finding.evidence) : null,
    history: finding?.history?.map(historyWords) ?? [],
  };
}
```

Một kênh RPC đang kết nối chỉ chứng minh khả năng liên lạc được, không chứng minh việc sao chép. Cần có một trạng thái mới trước khi master báo cáo tiến trình. Hàng đợi trống là đã rút hết; có xác nhận gần đây kèm hàng đợi mới là đang theo kịp. Dữ liệu chờ xử lý lâu là đang đuổi kịp, và hàng đợi không có xác nhận gần đây là bị trễ. Các khoảng thời gian được đo trên node nguồn để độ lệch đồng hồ giữa các máy chủ (clock skew) không tạo ra độ trễ ảo.

Các node mới báo cáo chính xác số byte payload UTF-8. `bufferSize` bao gồm các payload đang chờ xử lý; `retainedBufferSize` còn bao gồm các mục đã giải phóng đang chờ chu kỳ lưu giữ (retention). Cả hai đều không phải kích thước hệ thống tệp của SQLite, các chỉ mục hay WAL của nó. Một bản ghi đơn (singleton) được duy trì bởi các trigger giao dịch cùng các lượt tìm kiếm theo chỉ mục sẽ cung cấp trạng thái mà không cần quét toàn bộ hàng đợi ở mỗi lần thăm dò. Các lược đồ (schema) cũ sử dụng phương án dự phòng có đo đạc.

Đối tượng `evidence` tùy chọn tồn tại qua các lần thay thế daemon và quá trình lưu giữ thông thường:

| Trường | Ý nghĩa |
| ------ | ------- |
| `epoch`, `since`, `firstTrackedId` | Phạm vi của lịch sử đã ghi nhận; không có bảo đảm nào được suy ra cho dữ liệu trước đó |
| `producedThrough` | Số thứ tự cục bộ cao nhất được tạo trong bộ đệm này |
| `releasedThrough` | Chuỗi thứ tự liên tục không còn ở trạng thái chờ xử lý; có thể bao gồm các mục bị loại bỏ hoặc bị đẩy ra |
| `committedThrough` | Các biên nhận payload bền vững liên tục tính từ `firstTrackedId`; dừng lại ở mục đang chờ xử lý, chưa xác minh hoặc bị mất |
| `committedRows` | Các mục được xác nhận bởi lần commit cơ sở dữ liệu ban đầu hoặc quá trình đối soát gắn với payload sau đó |
| `discardedRows` | Các mục bị từ chối vĩnh viễn được giải phóng sau khi ghi nhận sự từ chối |
| `unverifiedRows` | Các mục đã giải phóng nhưng không có bằng chứng payload bền vững |
| `evictedRows` | Các mục chưa được gửi bị xóa bởi giới hạn bộ đệm cục bộ |
| `lastCommittedAt`, `lastLossAt` | Dấu thời gian đã lưu bền vững cho các lần commit được xác nhận và các mất mát đã biết |
| `reconciliation` | Các trường `verifiedRows`, `restoredRows`, `lastReconciledAt` sau này và phạm vi bằng chứng (`master` hoặc `source`) |

Số lượng `unverifiedRows` bằng không bao phủ kỷ nguyên (epoch) đã ghi nhận này tính từ `firstTrackedId`. Các hàng được đệm cũ hơn có thể có `syncOutcome = NULL` vì bộ tiếp nhận của chúng có từ trước cơ chế hạch toán biên nhận. Sự vắng mặt đó không khẳng định việc lưu giữ bền vững hay mất mát; chúng nằm ngoài ranh giới đối soát này và không được chứng nhận một cách âm thầm.

Các trường số thứ tự này là chuỗi, nhằm bảo toàn độ chính xác của số nguyên. Ranh giới đứng trước mục được theo dõi đầu tiên có nghĩa là chưa có biên nhận liên tục nào được chứng minh. Các bộ đếm áp dụng cho kỷ nguyên theo dõi đã nêu. Các mất mát vẫn hiển thị ngay cả khi hàng đợi trở nên trống; một lần khởi động lại hoặc lượt dọn dẹp lưu giữ không được xóa bỏ chúng.

Master lưu bền vững kết quả của mỗi biên nhận trong cùng giao dịch với dữ liệu của nó. Phản hồi bị mất và lô lặp lại vẫn giữ nguyên kết quả đó: một mục bị loại bỏ trước đó không bao giờ trở thành bản sao đã commit. Nếu việc ghi nhận loại bỏ thất bại, nguồn sẽ giữ mục đó ở trạng thái chờ xử lý. Bắt đầu từ migration `015_persistent_metrics`, các chỉ số được ghi thông qua adapter PostgreSQL của Titan trong cùng giao dịch đó. Do đó, các biên nhận thành công chứng minh rằng cả payload và mục sổ cái (ledger entry) của nó đều đã commit. Dấu thời gian đo lường gốc và node nguồn đã xác thực được bảo toàn.

Trên các daemon slave đã cập nhật, adapter SQLite của Titan ghi lịch sử biểu đồ và outbox sao chép trong cùng một giao dịch. Một lượt ghi outbox thất bại sẽ hoàn tác (rollback) cả hai; các lần thử lại với cùng ID mẫu (sample ID) sẽ không đưa thêm bản sao vào hàng đợi. Cơ chế này thay thế mốc đánh dấu thăm dò (polling watermark) vốn có thể bỏ sót các mẫu đến trễ. Quá trình lưu giữ biểu đồ không bao giờ xóa các mục outbox chưa được gửi.

Các `unverifiedRows` trong lịch sử không được tự động nâng cấp trạng thái sau khi nâng cấp phiên bản. Một đích đến trong bộ nhớ (in-memory) cũ hơn có thể đã nhận các giá trị mà không lưu bền vững các mẫu gốc của chúng. Các node cũ hơn có thể nhận các biên nhận bền vững mới ngay lập tức, nhưng cần bản cập nhật backend của riêng chúng để có được outbox cục bộ nguyên tử. Các giới hạn bộ đệm và bộ đếm mất mát đã biết tiếp tục được áp dụng; xem [chẩn đoán lưu trữ bền vững chỉ số](./observability.md#metric-persistence-and-confirmation).

### Đối soát biên nhận chỉ số lịch sử {#reconcile-historical-metric-receipts}

Sử dụng `omnitron --json node reconcile <node>` để kiểm tra các mục chỉ số đã được giải phóng nhưng vẫn còn lưu giữ. Thêm `--restore` khi có chủ định sửa chữa phần lịch sử đã xác định. Các trang được giới hạn theo số mục và số byte, cố định kỷ nguyên/ranh giới nguồn và trả về một con trỏ keyset. Hoạt động thu thập và sao chép thông thường vẫn tiếp tục độc lập.

Một mẫu chỉ khớp khi tên chỉ số, ứng dụng, node nguồn, nhãn (label), dấu thời gian gốc và giá trị của nó đều khớp. Các biểu đồ đã lấy mẫu lại (resampled) không phải là mẫu nguồn chính xác. Việc tái sử dụng một danh tính với nội dung khác sẽ làm giao dịch thất bại. Lịch sử bị thiếu được khôi phục bằng cùng danh tính mẫu ổn định và adapter PostgreSQL của Titan như quá trình nạp thông thường. Việc khôi phục một điểm cũ không thay thế giá trị gauge mới nhất.

Nhật ký giao dịch `sync_reconciliations` của master ghi lại một bằng chứng `present` hoặc `restored` mới, hàm băm payload, danh tính mẫu, kỷ nguyên nguồn, kết quả sổ cái gốc, ID biên nhận và thời điểm xác minh. Các mẫu được khôi phục, bằng chứng và bộ đếm tổng hợp được commit cùng nhau. Khẳng định `sync_ingested` ban đầu được bảo toàn: một lượt sửa chữa hôm nay không chứng minh rằng bộ tiếp nhận cũ đã commit dữ liệu tại thời điểm gửi ban đầu.

Ở phía nguồn, bằng chứng phải khớp với payload bất biến vẫn đang được giữ lại và kỷ nguyên tương ứng. Nhật ký của nó, việc giảm `unverifiedRows` và tăng `committedRows` được commit trong một giao dịch SQLite WAL/FULL duy nhất. Lượt xác nhận giữ trước khóa ghi (writer) SQLite trước khi đọc ảnh chụp nhanh (snapshot) nguồn, do đó quá trình nạp trực tiếp đồng thời không thể làm mất hiệu lực việc nâng cấp từ đọc lên ghi bị trì hoãn. `syncOutcome` và `syncedAt` gốc không thay đổi. Các trang lặp lại và phản hồi bị mất không thể đếm hoặc khôi phục một mục hai lần. Hãy thử lại cùng con trỏ đó sau khi thất bại; không cần đặt lại hàng đợi hay khôi phục cơ sở dữ liệu. Các danh mục khác, payload đã bị tỉa bỏ (pruned), các mục bị từ chối, nội dung xung đột và kỷ nguyên khác không thể được chứng nhận bằng đường dẫn khôi phục chỉ số này.

Nhật ký tùy chọn này có lịch sử `sync_reconciliation_migrations` được kiểm tổng (checksum) riêng, sử dụng trình chạy migration công khai của Omnitron thông qua Titan/Kysera. Nó thêm hai bảng và giữ nguyên registry lõi. Một worker đã được rà soát, biên dịch từ cùng mã nguồn, có thể đối soát một node cũ hơn song song với daemon đang chạy của nó mà không làm thay đổi quyền sở hữu ứng dụng hay các service unit. Hãy ghim (pin) và xác minh worker, sử dụng các phụ thuộc native hiện có của node, và kiểm thử mở lại cơ sở dữ liệu của nó với runtime cũ hơn trước. CLI thông thường sử dụng RPC và không bao giờ cài đặt ngầm một worker.

Quá trình khôi phục tuân thủ `monitoring.metrics.historyMaxAge`; dữ liệu đã commit nhưng bị thiếu sau thời hạn lưu giữ sẽ không được khôi phục lại một cách âm thầm. Một bằng chứng ghi nhận một lần commit trong quá khứ, không đồng nghĩa với việc lưu giữ payload vô thời hạn hay tính sẵn sàng của bản sao/bản sao lưu. Các nhật ký bằng chứng giữ lại hàm băm và danh tính độc lập với quá trình lưu giữ biểu đồ và hàng đợi, không lưu toàn bộ payload. Khi vẫn còn bất kỳ khoảng trống lịch sử chưa được giải quyết hoặc mất mát đã ghi nhận nào, ranh giới liên tục sẽ mang tính thận trọng và có thể giữ nguyên ở biên cũ. Nó chỉ tiến vượt qua vùng bất định đó khi mọi khoảng trống đều đã được giải quyết và không còn mất mát đã biết nào. CLI và Console phân biệt số lượng đã xác minh/đã khôi phục với lịch sử chưa được giải quyết; một nhật ký bằng chứng không đọc được vẫn là một lỗi chẩn đoán tường minh.

### Lịch sử trước khi có biên nhận bàn giao {#history-before-delivery-receipts}

Dữ liệu trước `firstTrackedId` không có bằng chứng bàn giao bền vững ban đầu. Lệnh `node reconcile` thông thường chủ ý chỉ hoạt động trong ranh giới đã được theo dõi. Một quy trình kiểm toán lịch sử lưu giữ tách biệt có thể xác lập những gì hiện có mà không ghi đè các xác nhận ban đầu hay đẩy ranh giới đó lùi về sau.

Hãy thực hiện theo thứ tự sau khi khôi phục lịch sử cũ:

1. Bảo toàn các bản chụp nhanh (snapshot) SQLite nhất quán trên các node gốc trước khi chính sách lưu giữ hàng đợi xóa thêm bằng chứng. Kiểm kê các bản chụp nhanh cũ hơn và các bản sao lưu PostgreSQL; loại trừ các cơ sở dữ liệu kiểm thử xác thực và các bản ghi smoke-test tổng hợp.
2. Xác minh danh tính các nguồn trùng lặp dựa trên toàn bộ nội dung của chúng. Hợp nhất các bản chụp nhanh lặp lại theo số thứ tự bộ đệm (buffer sequence) gốc hoặc UUID của log. Ghi lại mã băm (hash) tệp nguồn, cận thời gian chính xác, số lượng dòng và bất kỳ khoảng số thứ tự nào bị thiếu.
3. Kiểm tra các trang giới hạn (bounded page) đối chiếu với đích đến. Một metric phải khớp với tên, giá trị, dấu thời gian gốc và các nhãn đã chuẩn hóa của nó. Một gauge đã được lấy mẫu lại (resampled) không phải là phép đo gốc. Các log SQLite cũ chỉ giữ độ chính xác đến mili giây thay vì chuỗi micro giây khi truyền: hãy so sánh ở mức độ chính xác được giữ lại, bao gồm toàn bộ các trường có cấu trúc và số lượng bản ghi giống nhau.
4. Chỉ khôi phục các bản ghi đủ điều kiện đang bị thiếu. `reconcileHistoryPage` sử dụng bộ điều hợp giao dịch PostgreSQL của Titan; payload, bằng chứng trang và bộ đếm tiến độ được commit cùng nhau với cấu hình PostgreSQL bền vững. Hãy khai báo tường minh giao thức truyền tải đã xác thực, runtime native và ngân sách bộ nhớ/trang trong worker bảo trì đã được rà soát. Daemon không bao giờ tự động cài đặt hay thực thi ngầm một worker như vậy.
5. Lặp lại việc so sánh nội dung ở chế độ chỉ đọc sau khi khôi phục. Lưu giữ các bản chụp nhanh và báo cáo kiểm toán, bao gồm mọi khoảng chưa giải quyết hoặc giới hạn về độ chính xác.

Các tệp thô có thể cung cấp thêm các sự kiện không có trong các bản chụp nhanh cơ sở dữ liệu. Hãy bảo toàn các tệp gốc trên máy chủ của chúng, bao gồm một khoảng byte cố định đối với các tệp đang hoạt động. Chỉ nhập các bản ghi có dấu thời gian tuyệt đối đáng tin cậy và danh tính sự kiện rõ ràng. Kiểm tra cả toàn bộ nội dung có cấu trúc lẫn thời gian và thông điệp của sự kiện hiện có trước khi chèn: sự không khớp về metadata là một trường hợp chưa giải quyết tường minh, chứ không phải lý do để thêm bản sao hoặc ghi đè dòng cũ. Hãy lưu trữ riêng các dòng không có ngày tháng và các bản ghi nhiều dòng chưa hoàn chỉnh; số lượng dòng vật lý không đồng nghĩa với số lượng sự kiện bị mất.

Một xung đột về thời gian/thông điệp chỉ có thể được giải quyết khi có thêm bằng chứng về danh tính. Ví dụ, hai bản ghi vòng đời liền kề có thể mang các giá trị `workerId` khác nhau trong cùng một mili giây. Hãy so sánh các dòng gốc, mã băm của chúng và tất cả các trường đã lưu trước khi coi chúng là hai sự kiện tách biệt. Chỉ riêng một giá trị metadata khác biệt không đủ để kết luận sự kiện đó bị thiếu hay chính sự kiện đó đã bị biến đổi.

Ghi lại một đợt khôi phục đã được rà soát dưới dạng một `HistoryManifest` mới với `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (từ `historyGapDigest`), `evidenceDigest` và một `explanation` ngắn gọn. Tham chiếu này phải khớp với một nguồn đã được xác minh trước đó trên cùng node và danh mục, với số lượng khoảng trống dương đã biết bằng với số lượng kỳ vọng của nguồn mới. Manifest gốc và các bằng chứng trang vẫn giữ nguyên không đổi. Số lượng không xác định, dấu vân tay bị thay đổi, các đợt khôi phục cạnh tranh nhau và các bản ghi đã hết hạn không thể đóng một khoảng trống. Chỉ giao dịch cuối cùng chứa đầy đủ mọi dòng kỳ vọng và chuỗi băm chính xác mới xuất ra bằng chứng khôi phục tách biệt. Đây là các thao tác bảo trì đã được rà soát, không phải một RPC mới chấp nhận các cờ giải quyết tùy ý.

`sync_history_sources` lưu trữ các manifest bất biến và tiến độ; `sync_history_pages` lưu trữ các mã băm trang theo thứ tự và kết quả commit. Lịch sử migration có kiểm tra checksum tách biệt của chúng sử dụng trình chạy Omnitron/Titan/Kysera. Các trang tạo thành một chuỗi băm mà mã băm tổng kết (digest) cuối cùng và tổng số dòng phải khớp với manifest nguồn. Một phản hồi bị mất có thể phát lại (replay) cùng một trang; dữ liệu bị thay đổi, chuỗi bị đứt gãy hoặc danh tính xung đột sẽ làm giao dịch thất bại. Một đợt nhập dang dở vẫn được đánh dấu tường minh là chưa hoàn chỉnh. Quá trình thu nhận thông thường, các gauge trực tiếp, bộ đếm nguồn và quyền sở hữu ứng dụng không bị ảnh hưởng.

Kiểm tra mức độ bao phủ bằng `omnitron node check <node>` hoặc mở rộng mục **History before receipts · coverage and gaps** trong phần chẩn đoán node của Console. Cả hai đều đọc cùng một DTO `history`: cận thời gian nguồn, số dòng đã kiểm tra/kỳ vọng, số lượng hiện có/đã khôi phục, thời gian xác minh, độ chính xác dấu thời gian được giữ lại và các khoảng trống tường minh. Một khoảng trống đã khôi phục sẽ hiển thị giải thích, thời gian xác minh và ID nguồn tách biệt của nó dưới mục `resolved`; các khoảng trống chưa giải quyết vẫn tiếp tục hiển thị. Một khoảng nguồn đã xác minh không chứng thực cho lịch sử trước đó. Số lượng dòng bị thiếu chưa xác định sẽ vẫn giữ trạng thái chưa xác định; một hàng đợi trống không thể biến con số đó thành bằng không.

Tuân thủ chính sách lưu giữ đã cấu hình trong quá trình sửa chữa. Việc khôi phục metric từ chối các điểm dữ liệu vượt quá giới hạn lịch sử của nó. Các log bị thiếu nằm ngoài giới hạn thời gian log đã chọn được tính là `expiredRows` và giữ nguyên trong các kho lưu trữ nguồn đã bảo toàn; chúng không bị chèn lại chỉ để rồi lại bị cắt tỉa. Bằng chứng commit mô tả một đợt kiểm toán tại một thời điểm cụ thể, không phải sự lưu giữ vĩnh viễn mọi payload. Các bản sao lưu cơ sở dữ liệu có thể chứng minh độc lập các UUID log hiện có và toàn bộ nội dung của chúng mà không cần tạo bản sao thứ hai trong bảng đang hoạt động.

### Các gói node native có khả năng tái lập {#reproducible-native-node-bundles}

Chuẩn bị các bản cập nhật daemon native song song bên cạnh phiên bản đang chạy. Một gói (bundle) có chứa `package-lock.json` được cài đặt bằng `npm ci --omit=dev`; trình cài đặt từ chối mọi thay đổi đối với tệp lock đó trước khi phát hành thư mục ứng viên. Các gói cũ hơn không có tệp lock vẫn giữ nguyên đường dẫn cài đặt của chúng, nhưng phiên bản của các phụ thuộc bắc cầu (transitive dependency) sẽ không được đóng băng. Hãy đính kèm và xác thực tệp lock khi chuẩn bị triển khai lặp lại trên toàn đội máy (fleet).

Cài đặt và kích hoạt là hai bước tách biệt. Quá trình cài đặt xác minh mã băm của gói lưu trữ, cài đặt vào một thư mục đồng cấp mới tinh, thực thi CLI của nó và ghi lại cây phụ thuộc thu được. Việc tái sử dụng phiên bản đó sẽ xác minh toàn bộ biên nhận cài đặt của nó. Quá trình này không sửa chữa trực tiếp lên bản phát hành đang chạy. Các phụ thuộc native phải được biên dịch và kiểm thử trên đúng hệ điều hành, kiến trúc và Node runtime đích; một runtime đóng băng trên macOS không phải là một gói dành cho Linux.

Một daemon vẫn đang sở hữu các tiến trình ứng dụng cần được khởi động lại có kiểm soát để cập nhật toàn bộ node. Trước tiên, hãy ghi nhận chính xác danh mục các ứng dụng đang chạy và đã dừng, chính sách khởi động dự án, phiên bản framework hiện tại, đơn vị dịch vụ (service unit), trạng thái riêng tư và hàng đợi nhân bản. Mỗi ứng dụng phải khai báo xem các phụ thuộc của nó có độc lập hay không hoặc cung cấp một hợp đồng liên kết framework (framework-binding contract) có thể đảo ngược. Hãy xác minh cả liên kết ứng viên lẫn việc khôi phục liên kết trước đó trên các bản sao cô lập trước khi bảo trì. Bảo toàn các bản phát hành, thông tin xác thực và dữ liệu của ứng dụng trong quá trình khôi phục phiên bản cũ (rollback); không bao giờ khôi phục một cơ sở dữ liệu nhân bản cũ đè lên các bản ghi đã thu thập sau thời điểm sao lưu.

Trước khi kích hoạt, Omnitron đọc các khai báo khởi động (bootstrap declaration) trên đĩa của các ứng dụng trực tuyến trước đó bằng trình đọc cô lập của bản ứng viên, tệp thực thi Node đang phục vụ, các tham số preload, thư mục làm việc và môi trường riêng tư. Nếu việc đọc thất bại, quá trình chuyển đổi sẽ bị từ chối trước khi bất kỳ tiến trình nào bị dừng hoặc phụ thuộc nào bị liên kết lại; CLI và Console đều nhận được cùng một lỗi nâng cấp. Biến môi trường được giữ lại trên node và không được ghi vào danh mục kiểm kê hay biên nhận khôi phục. Các đường dẫn bootstrap giống hệt nhau chỉ được kiểm tra một lần, các ứng dụng ngoại tuyến không được nạp vào, và các ứng dụng cổ điển vẫn được bảo vệ bởi các hợp đồng liên kết và kiểm tra sức khỏe của chúng. Tổng thời hạn cho bước đọc này là hai phút. Bước này xác thực trình nạp (loader) đối với các liên kết ứng dụng hiện tại; nó không thay thế cho việc kiểm thử các liên kết ứng viên trên các bản sao cô lập.

Việc đọc khai báo không nạp toàn bộ mọi module của worker. Trước khi chuyển đổi một runtime ứng dụng cô lập hoặc được ghim phiên bản, hãy xác minh toàn bộ đồ thị phụ thuộc npm vật lý cũng như mã băm của các gói và các native addon. Một phụ thuộc được khai báo là `process`, `buffer` hoặc `events` là một gói npm mặc dù Node có module dựng sẵn trùng tên; một manifest thay thế bằng module dựng sẵn có thể vượt qua kiểm tra mã băm nhưng lại thất bại khi gặp lệnh import như `process/`. Hãy lưu giữ trình xác minh và bản chụp nhanh phụ thuộc của từng đăng ký cùng với các tạo phẩm (artifact) của nó, và từ chối các bản chụp nhanh không đầy đủ trước khi dừng ứng dụng.

Cập nhật từng node một. Xác minh tình trạng sức khỏe, xác thực RPC và tiến độ nhân bản của mọi ứng dụng đã chạy trước đó trước khi chuyển sang node tiếp theo. Chỉ riêng việc daemon đang chạy không đáp ứng đủ kiểm tra này. [Quy trình chuyển giao backend](./backend-handoff.md) chỉ khả dụng sau một quá trình chuyển đổi chủ sở hữu thường trú (resident-owner) được chuẩn bị riêng; một đợt nâng cấp gói thông thường không âm thầm thay đổi quyền sở hữu tiến trình hay tài khoản hệ thống.

### Nâng cấp cuốn chiếu và thay thế cơ sở dữ liệu {#rolling-upgrades-and-database-replacement}

Nâng cấp master và các node một cách độc lập. Các master mới đính kèm một biên nhận có phiên bản với `committedIds` và `discardedIds`; các node cũ sẽ bỏ qua trường bổ sung này. Các node mới vẫn chấp nhận các xác nhận (acknowledgement) cũ và ghi nhận chúng ở trạng thái chưa xác minh. Một worker chỉ đẩy dữ liệu đến một bộ nhận tùy chỉnh cần phải hỗ trợ cơ chế kéo có xác thực (authenticated pull) trước khi nâng cấp controller của nó. Hãy kiểm tra trạng thái mesh mới nhất và một biên nhận mới trước khi tiếp tục triển khai.

Các ID đang chờ xử lý hiện có được giữ nguyên không đổi trong quá trình migration SQLite. Các mục mới được nối thêm sẽ sử dụng một buffer epoch ngẫu nhiên bền vững và số thứ tự trên đường truyền. Do đó, một cơ sở dữ liệu cục bộ mới không thể xung đột với các ID của cơ sở dữ liệu trước đó trong sổ cái (ledger) của master. Biên nhận từ một epoch khác sẽ bị từ chối. Việc khôi phục một bản chụp nhanh cơ sở dữ liệu không tương đương với việc tạo một cơ sở dữ liệu mới: hãy khôi phục toàn bộ trạng thái của nó cùng nhau và điều phối việc phát lại (replay) với master. Không sao chép bảng hoặc đặt lại (reset) chuỗi số thứ tự một cách thủ công.

Bằng chứng SQLite sử dụng trình chạy migration công khai của Omnitron, được hỗ trợ bởi Titan và Kysera. Các thay đổi lược đồ (schema) và lịch sử migration được commit cùng nhau. Migration này mang tính bổ sung (additive) và không có cơ chế rollback tự động mang tính phá hủy. Các master cũ hơn có thể xác nhận các lô từ node mới, nhưng biên nhận của chúng vẫn ở trạng thái chưa xác minh. Sau khi một node bắt đầu phát ra các ID có kèm epoch, việc hạ cấp tệp nhị phân của nó đòi hỏi một kế hoạch tương thích tường minh: một producer cũ hơn sẽ quay lại dùng ID dạng số và có thể gửi lại một mục đang chờ xử lý dưới một khóa sổ cái khác. Các kiểm tra tương thích backend bao gồm cả sổ đăng ký migration của master và của node cục bộ. Migration `014_replication_receipts` của master đánh dấu các kết quả lịch sử là chưa xác minh vì không thể suy luận đáng tin cậy các bản ghi đã bị loại bỏ trước đó. Sổ cái chống trùng lặp (deduplication ledger) có một cửa sổ thời gian lưu giữ; nó không phải là một kho lưu trữ exactly-once vô hạn.

## Phân phối bản cập nhật hệ thống Linux {#linux-system-delivery}

Một máy chủ Linux đã đăng ký có thể nhận một operator đã được thẩm định và một host plan trong khi các dịch vụ hiện tại của nó vẫn tiếp tục chạy. Hãy xem việc phân phối và kích hoạt là hai bước phê duyệt riêng biệt. Sử dụng tài khoản quản trị viên và lưu giữ nguyên vẹn các inbox ID, manifest digest và bản đánh giá ban đầu cho từng máy chủ.

| Giai đoạn | Lệnh | Bằng chứng cần lưu giữ |
| --- | --- | --- |
| Xác định máy chủ | `omnitron fleet rollout delivery-recipient <node>` | Bản đăng ký quản trị đã ghim. Lệnh này đọc bản ghi của controller mà không liên hệ với node. |
| Tiếp nhận kho lưu trữ receiver | `omnitron fleet rollout import-receiver-catalog <directory>` | Bản đánh giá catalog cục bộ của kho lưu trữ gốc và bằng chứng thẩm định độc lập. |
| Gắn kết receiver | `omnitron fleet rollout import-receiver <binding>` | Inbox ID cục bộ và manifest cho bên nhận đã chọn. |
| Cài đặt receiver | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` trả về một digest. `install` và `inspect` yêu cầu digest đó cùng với manifest gốc. Hạn mức dung lượng phân vùng trước khi truyền và sau khi giải nén sẽ dự trữ `runtimeReserveBytes` (1/64 dung lượng, 1–8 GiB) cộng với dung lượng cho archive, verifier, source, bản sao và phần làm tròn trên `/root` và `/root/.omnitron-maintenance/runtime/releases` (khi có đầy đủ số liệu phân vùng, các từ chối do thiếu hụt sẽ đính kèm chính xác số byte còn thiếu cho từng vai trò). Các từ chối dự trữ trước khi sao chép đã xác nhận sẽ ghi lại `runtime-copy-refused` (`copy-refused.json`, nhật ký kiểm tra `refused-before-copy`); một slot trống có kết quả không xác định sẽ ghi lại `passive-receiver-vacancy` (`replayAuthorized: false`). Sử dụng `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` cùng với một inspector độc lập đã cài đặt để hoàn tất một passive receiver chưa được giải quyết mà không phát lại quá trình cài đặt ban đầu. Việc thu hồi một bản tải lên passive receiver sẽ ghi lại biên nhận bền vững `upload-retired.json` để các bước chuẩn bị catalog tiếp theo chỉ chạy `verify-tree` trên các slot đã thu hồi trước khi quay về phương thức truyền catalog thông thường. Quá trình cài đặt giữ nguyên lựa chọn runtime hiện tại. |
| Nhập một operator hoặc plan | `omnitron fleet rollout delivery-import <binding>` | Một inbox cục bộ và manifest riêng biệt cho mỗi lần phân phối. |
| Phân phối các đầu vào | `omnitron fleet rollout delivery <operation> <inboxId>` | Lưu giữ recipient digest từ `review`. Sử dụng nó cho `operator` hoặc `plan` và cho `inbox-status` hoặc `inspect` sau này. Bước chuẩn bị kernel catalog (`stageCatalogRuntime`) tái sử dụng tệp `runtime.tgz` được giữ lại của một passive receiver đã xác minh qua stdin mà không cần tải lại các byte giống hệt nhau. |
| Đánh giá việc chuyển đổi | `omnitron fleet rollout system-transition prepare <inboxId>` | Sử dụng inbox của **plan**, manifest của nó, bản đánh giá bên nhận và phiên bản lựa chọn native. Kiểm tra các stack được trả về cùng số lượng ứng dụng và container trước khi phê duyệt. |
| Quan sát, niêm phong hoặc xác thực lại một lần chuyển đổi trực tiếp | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` xác thực các bản xem trước runtime được giữ lại và cấu hình khởi động khôi phục đã lưu (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` hiển thị một chẩn đoán giới hạn `refusal-<hostReview>-<uuid>.json` khi thất bại mà không lặp lại bước prepare; `observe-external --review <sha256>` đối soát một bản cài đặt trực tiếp đã hoàn tất độc lập trên một plan schema-5 chưa thực hiện bằng digest biên nhận `runtime update status --journal` đã được máy chủ chấp nhận; `system-seal` (hoặc `xec update seal-deploy`) niêm phong một bản chuẩn bị trực tiếp chưa được xác nhận thông qua một operator đã xác minh độc lập mà không khởi chạy quá trình thay thế; `system-revalidate` (hoặc `xec update revalidate-deploy`) gia hạn một lần lựa chọn khởi chạy stack được bảo toàn đã niêm phong thông qua một renewal operator độc lập với các mục ghi nhận attempt/ack/verification bền vững (`node.system-transition.revalidate.<op>`). |
| Cặp user-manager trên Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Đăng ký chỉ đọc (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), đặt kho lưu trữ user-manager operator đã thẩm định (`xec host-operator --user-pair`), quan sát và phân phối một plan `userDeploymentPolicy` schema-1, và thực thi hoặc quan sát lệnh resident user-pair đã phê duyệt (`xec update deploy <policy>` với `kind: 'user'`). |

Đây là tên các lệnh. Sử dụng `--help` của CLI đã ghim để xem các đầu vào bắt buộc.
Chỉ `apply` của quá trình chuyển đổi mới có thể yêu cầu thực hiện chuyển đổi đã đánh giá. Cả `apply`
và `recover` đều yêu cầu digest chuẩn bị ban đầu trong `--review`, bên cạnh
digest bên nhận trong `--recipient-review`.

#### Thiết lập một máy chủ Linux trống làm slave thường trú {#commission-empty-linux-slave}

Đối với một máy chủ Linux mới chưa cài đặt dịch vụ systemd nào của Omnitron (cả
trình quản lý systemd hệ thống và người dùng đều báo cáo vắng mặt `omnitron-owner.service` và
`omnitron-daemon.service`), hãy thiết lập cặp unit ở trạng thái dừng theo ba bước
tách biệt:

1. Dưới tài khoản dịch vụ không phải root chuyên dụng (với `OMNITRON_HOME` bằng
   `~/.omnitron` của tài khoản đó), kiểm tra và chỉ ghi chính sách resident slave
   (`config.json` với `executionHost.enabled: true`, được theo dõi bởi
   `runtime/initial-slave.json`):
   `omnitron --json service initialize-system-slave --check` tiếp theo là
   `omnitron --json service initialize-system-slave <review>`.
2. Dưới cùng tài khoản chuyên dụng đó, chuẩn bị các unit hệ thống bằng
   `omnitron service install --scope system --prepare`, sau đó xuất bản bản ghi
   giám sát riêng tư đầu tiên (`supervision.json` và `execution/`, được theo dõi bởi
   `runtime/initial-supervision.json`):
   `omnitron --json service publish-initial-system-plan --check` tiếp theo là
   `omnitron --json service publish-initial-system-plan <review>`.
3. Với tư cách quản trị viên máy chủ (`root`, sử dụng một runtime độc lập đã xác minh trong
   môi trường sạch với `HOME=/root` và không có `OMNITRON_HOME`, `NODE_OPTIONS` hay
   `NODE_PATH`), đánh giá, cài đặt hoặc quan sát cặp unit `/etc/systemd/system`
   đang dừng (ghi các dấu mốc dưới `/var/lib/omnitron-system-pair` và thoát với mã
   `1` khi ở trạng thái `partial`):
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

Đối với việc thay thế nguội trực tiếp không giám sát theo mô hình A→C cho cả ba vai trò trên Linux systemd
(bao gồm systemd 249, sử dụng các đối số `systemd-run` nguyên văn), hãy dùng
`xec update deploy <policy>` hoặc `xec update host-auto <policy>` khi ứng viên C
quảng bá `directPairRestartProtocol: 1` (đã thẩm định trên Node `22.23.4` hoặc `24.10.0`
với hai biên nhận bản dựng native liên tiếp `[A, C]`, diễn tập khôi phục tự động
sau 3 lần kiểm tra không đạt trạng thái khỏe mạnh trong ít nhất 30 giây). `xec update deploy` lưu bền vững
`acceptedUnits` (các dấu vân tay SHA-256 của unit owner/guardian) trong `operation.json`
cho lần đăng ký chính sách tiếp theo, hỗ trợ `releaseTrees` trong chính sách để xác minh
các lần di dời cây ứng dụng đã phê duyệt trước khi chuẩn bị, tại thời điểm chấp nhận và khi khôi phục,
và chỉ dọn dẹp các tệp `runtime.tgz` trùng lặp trong inbox đã được xác minh sau khi
chấp nhận bền vững (trong khi các lần cài đặt receiver kế nhiệm thông thường với `receiverRetentionProtocol: 1`
chỉ thu hồi các bản sao `source/` và `runtime.tgz` trùng lặp của lần tải lên trước đó theo
hợp đồng thuê khi còn đủ ngân sách RPC, không bao giờ thực hiện trên `inspect`, và sau các bản
cập nhật nguội phạm vi system hoặc user trên Linux đã được xác nhận, controller tự động
suy ra các cạnh triển khai đã chấp nhận liên tiếp và điều phối một hợp đồng thuê lưu giữ riêng biệt
— `service system-transition retire --retention <hex>` hoặc
`service user-pair-retention --request <hex>` — xác minh cả bốn kho SQLite cục bộ,
các tiến trình đang hoạt động và các tạo phẩm current/rollback/bootstrap trước khi
gỡ bỏ và xóa runtime bị thay thế đồng thời ghi kiểm tra
`node.runtime.retention`). Trước khi truyền các tạo phẩm lớn, hãy kiểm tra mức sử dụng
đĩa đã cấp phát trên máy chủ bằng `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(tạo một Pipeline chỉ đọc kiểm tra mã ghim SSH trước khi chạy GNU `du` có giới hạn ở
mức ưu tiên nhàn rỗi, hoặc `df` kiểm tra dung lượng/inode cho `/` và `/home` với
`--tree capacity`). Đối với các máy chủ Linux user-manager (`kind: 'user'`), hãy kiểm tra
máy chủ đã đăng ký ở chế độ chỉ đọc bằng `omnitron --json fleet rollout user-enrollment <file>`,
đăng ký kho lưu trữ operator đã xác minh tại
`$OMNITRON_HOME/user-pair-operators/<review>` bằng
`xec host-operator <commit> ... --user-pair [--native-archive <file>]`, và chạy
`xec update deploy <policy>` để thực hiện chuẩn bị backend một lần đánh giá,
tạm giữ/xác minh/nhả gateway đã ghim theo bản phát hành/bên nhận
(`omnitron stack maintenance --user-hold <hex>`), bàn giao resident user-pair
(`verifyManagedBoot`), và thu hồi sau chấp nhận đối với tối đa một bản sao `.install-<token>`
chưa xuất bản của trình cài đặt đã ngừng hoạt động được thu hồi trước đó. Sử dụng
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
để tách biệt việc tải xuống kho lưu trữ khỏi khóa đọc dựa trên một tệp `NATIVE.json` đã đánh giá
hoặc tái sử dụng một tệp ZIP GitHub Actions riêng tư đã xác minh,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`
để niêm phong một bản chuẩn bị trực tiếp chưa được xác nhận mà không phát lại nó,
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]`
để gia hạn một lần lựa chọn khởi chạy stack được bảo toàn đã niêm phong thông qua một
renewal operator độc lập,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`
để thu hồi một mục `pending: 'prepare'` đã lỗi thời trong nhật ký cục bộ sau một
bản cài đặt trực tiếp đã được chấp nhận hoặc một lần di dời lịch sử đã được xác minh (không bao giờ thực hiện đối với một lệnh
apply chưa chắc chắn), và `xec host-client` để tạo một trình khởi chạy quyền `0700` thực hiện hạ quyền root qua
`runuser` cho CLI đã chọn của tài khoản dịch vụ.

**Nếu phản hồi bị mất**, hãy giữ nguyên inbox đó. Đối với cài đặt phía bộ nhận, hãy dùng
`receiver inspect`. Đối với phân phối thụ động, hãy so sánh `delivery inbox-status`
với `delivery inspect`. Đối với quá trình chuyển đổi, hãy kiểm tra `system-transition status` /
`observe` cùng với biên nhận gốc của instance và
operator trước khi cân nhắc khôi phục. Việc gửi thêm một yêu cầu apply khác
có thể làm gián đoạn quá trình chuyển mạch đang diễn ra.

### Nơi host tiếp quản {#linux-host-operations}

Trên máy nhận, `omnitron service system-delivery` kiểm tra endpoint đã đăng ký,
tài khoản và instance vật lý trước khi nhận tệp;
`omnitron service receiver-completion` và `omnitron service receiver-retention`
xử lý việc hoàn tất bộ nhận thụ động và dọn dẹp các lần tải lên trước đó;
`omnitron service system-preview` đọc cả các bản xem trước runtime được giữ lại lẫn các kiểm tra khởi động rollback đã lưu
dưới tài khoản dịch vụ; và
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`, `retire` với `--retention <hex>`) giám sát quá trình chuyển đổi cặp systemd đã được duyệt
(cùng với lệnh ẩn `omnitron service system-seal` để niêm phong
các bản chuẩn bị trực tiếp chưa được xác nhận và lệnh ẩn `omnitron service system-revalidate`
để gia hạn một lần lựa chọn khởi chạy stack được bảo toàn đã niêm phong). Đối với việc đưa host trống vào vận hành,
tài khoản chuyên trách chạy `initialize-system-slave` và
`publish-initial-system-plan`, còn quản trị viên root chạy
`system-pair-initial`. Đối với các host sử dụng Linux user-manager,
`omnitron service user-enrollment` (chỉ đọc), `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`),
worker ẩn `omnitron service user-pair-maintenance` và worker ẩn
`omnitron service user-pair-retention` xử lý việc đăng ký chỉ đọc,
đặt operator theo lease, gắn kết kế hoạch, giữ gateway, thực thi một lần và
thu hồi runtime đã bị thay thế. Quá trình đối soát phía host có thể kiểm tra một thao tác bị gián đoạn.
Khởi động chuyển tiếp sau khi thay thế từ bên ngoài yêu cầu một digest `review-forward`
riêng biệt. `omnitron service system-transition-worker` là một worker ẩn
được khởi chạy bởi cơ chế chuyển đổi. Không gọi thủ công lệnh này.

Xem [hướng dẫn nâng cấp host 0.4.49](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md),
[hướng dẫn hoàn tất bộ nhận](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/receiver-completion.md),
[hướng dẫn triển khai](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/DEPLOYMENT.md) và
[hướng dẫn dung lượng cluster](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/CLUSTER-CAPACITY.md)
để biết các đầu vào thẩm định, điều kiện tiếp nhận, chính sách dung lượng replica và quy trình khôi phục.

### Dung lượng cluster và tiếp nhận cuốn chiếu {#cluster-capacity-and-rolling-admission}

Khai báo trường tùy chọn `capacity` (`StackCapacity`) trên một stack trong `omnitron.config.ts` để
tính toán số lượng replica bắt buộc (`serving + reserveNodes` dựa trên số kết nối đỉnh, số yêu cầu
mỗi giây đỉnh và biên dự phòng) cùng chi phí host tối thiểu tùy chọn. Các đợt triển khai cluster cuốn chiếu
tự động tạm dừng nếu còn ít hơn `required - 1` host sẵn sàng khác
(với các quan sát có tuổi `<= 30s`), ưu tiên chủ sở hữu di trú rồi đến
các slot đã được xác nhận là trống hoặc đã dừng, và ghim việc cấp phát cơ sở dữ liệu Redis trên toàn stack trước khi
chọn từng node. Kiểm tra và chuẩn bị trước các bổ sung bằng
`omnitron topology capacity <project> <stack> [--draft]`.

## Mô hình đa vùng {#multi-region-patterns}

Sử dụng một cluster ID và một cơ sở dữ liệu thẩm quyền riêng biệt cho mỗi vùng độc lập. Một
control plane duy nhất xuyên vùng yêu cầu mọi thành viên tham gia phải tiếp cận được cùng một
primary có quyền ghi trong phạm vi thời hạn lease của mình. Các node được quản trị độc lập có thể
sử dụng kho kiểm kê và nhân bản của fleet mà không cần ghi danh vào một cluster.

## Mất kết nối và chuyển đổi dự phòng cơ sở dữ liệu {#connectivity-loss-and-database-failover}

Một controller bị phân tách mạng sẽ mất thẩm quyền sử dụng được khi việc gia hạn thất bại hoặc
hạn chót cục bộ trôi qua. Một worker không thể đọc từ primary có thẩm quyền
sẽ từ chối hiệu lực dừng mới. Một standby chỉ có thể đọc không thể cấp phép dừng.
Sau khi khôi phục cơ sở dữ liệu, hãy so sánh lịch sử lease đã khôi phục với các epoch
được các máy nhận chấp nhận. Một epoch cũ hơn hoặc một incarnation xung đột tại cùng
epoch đòi hỏi phải đối soát. Giữ nguyên các chủ sở hữu ứng dụng hiện tại và kiểm tra
biên nhận của các node trước khi thử lại một thao tác dở dang.

## Vận hành {#operations}

| Mục tiêu | Lệnh |
| -------- | ---- |
| Kiểm tra trạng thái cluster | `omnitron cluster status` |
| Giải phóng quyền lãnh đạo hiện tại (quản trị viên) | `omnitron cluster step-down` |
| Đăng ký một node | `omnitron node add --name N --host H ...` |
| Kiểm tra tất cả các node | `omnitron node check` |
| Liệt kê thành viên fleet và các hold | `omnitron fleet list` |
| Đặt hold điều phối vị trí (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Khôi phục thành viên đã drain | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Giải phóng thành viên đã drain đang ngoại tuyến (quản trị viên) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Kết nối từng node | `omnitron node check <id>` |
| Diễn tập gửi cảnh báo | `omnitron node alert-drill <node> [--reconnect]` |
| Đối soát chỉ số worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Trạng thái fleet | `omnitron fleet status` |
| Tình trạng fleet | `omnitron fleet health` |
| Chỉ số fleet | `omnitron fleet metrics` |

## Các phản mẫu {#anti-patterns}

- **Coi một leader đã quan sát được là sự cấp phép cho một hiệu lực về sau.** Cần yêu cầu
  một epoch hiện hành tại transaction cơ sở dữ liệu hoặc tại máy nhận từ xa.
- **Dùng các cơ sở dữ liệu độc lập cho các controller trong cùng một không gian tên điều phối.** Mọi
  ứng viên đều phải dùng một thẩm quyền ghi duy nhất mà quá trình khôi phục của nó bảo toàn được các epoch.
- **Trộn lẫn cơ chế bỏ phiếu ngang hàng cũ với lease PostgreSQL.** Hãy chuyển đổi toàn bộ
  các thành viên được bật thông qua một kế hoạch đã duyệt trước khi tiếp nhận công việc có điều phối.
- **Xóa các hàng lease đã hết hạn.** Điều này sẽ đặt lại các epoch rào chắn; hãy giải phóng quyền sở hữu
  mà không xóa lịch sử của nó.
- **Chờ pool/khóa không giới hạn.** Hãy cấu hình thời hạn lấy kết nối pool hữu hạn;
  các thao tác lease vốn đã giới hạn sẵn câu lệnh SQL và thời gian chờ khóa.
- **Coi `OmnitronSync` như RPC độ trễ thấp.** Đây là cơ chế nhân bản
  theo lô với nhịp kéo từ master danh định là 15 giây. Đối với điều phối
  liên daemon thời gian thực, hãy dùng RPC trực tiếp tới dịch vụ
  tương ứng.
- **Chỉnh sửa `data/daemon-state.db` của một slave và kỳ vọng thay đổi sẽ lan truyền.**
  Các slave nằm ở tuyến dưới của cấu hình master. Mọi chỉnh sửa sẽ bị ghi đè trong
  lần đồng bộ tiếp theo.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md#cluster-subsystem) — vị trí của
  cluster trong hệ thống
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — các trường cấu hình cluster
