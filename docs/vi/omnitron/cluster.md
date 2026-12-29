---
sidebar_position: 9
id: "vi/omnitron/cluster"
slug: "/vi/docs/omnitron/cluster"
title: "Cụm (Cluster) + Đội node (Fleet)"
description: "Omnitron đa node — bầu chọn leader, nhân bản trạng thái và vận hành đội node (fleet)."
locale: "vi"
canonicalId: "omnitron/cluster"
canonicalSha256: "1fd88246587d1191"
---

# Cụm (Cluster) + Đội node (Fleet) {#cluster-fleet}

Khi bạn chạy Omnitron trên nhiều hơn một node, hai hệ thống con sẽ phối hợp
chúng: **cluster** (bầu chọn leader, đảm bảo tính nhất quán của control-plane)
và **fleet** (danh mục node, truy vấn liên node).

Trang này trình bày cả hai hệ thống đó. Người vận hành trên một node duy nhất
có thể bỏ qua — không thành phần nào trong số này chạy nếu không bật
`cluster.enabled: true` hoặc chưa đăng ký các fleet node.

Đã được đối chiếu xác minh với `apps/omnitron/src/cluster/` và
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Để có phần giới thiệu trực quan về các khái niệm owner, guardian, cấu trúc liên kết
(topology) của node và thuật ngữ trên Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Hai vai trò, hai tầng {#two-roles-two-layers}

| Tầng | Khái niệm | Service ID |
| ----- | ------- | ---------- |
| Cluster | Leader / follower giữa một tập hợp nhỏ các daemon | `OmnitronCluster` |
| Fleet | Danh mục node, các thao tác fleet liên node | `OmnitronFleet`, `OmnitronNodes` |
| Đồng bộ trạng thái | Nhân bản theo lô (batch replication) giữa daemon với daemon | `OmnitronSync` |

Daemon ở chế độ `role: master` đóng vai trò là control plane. Daemon ở chế độ
`role: slave` chạy độc lập và đồng bộ ngược về master thông qua `OmnitronSync`.
Cơ chế điều phối cluster tùy chọn theo dõi bên đang nắm giữ lease cơ sở dữ liệu
hiện tại thông qua `OmnitronCluster`; cơ chế này không tự động chuyển giao quyền
sở hữu ứng dụng.

## Khi nào dùng thành phần nào {#when-to-use-what}

| Mô hình triển khai | Thành phần sử dụng |
| ----- | --- |
| Một máy đơn lẻ, không cần HA | Không dùng cả hai — mặc định `role: master`, không có cluster |
| Nhiều máy, không có khái niệm leader (mỗi daemon độc lập) | Fleet — đăng ký các node và truy vấn trên toàn bộ chúng |
| Nhiều controller cần quan sát thẩm quyền dùng chung | Điều phối lease PostgreSQL tùy chọn; các tác động bên ngoài vẫn yêu cầu cơ chế rào chắn tại bên nhận (recipient fencing) |
| Đa vùng (multi-region) với các edge độc lập đồng bộ về một master trung tâm | Fleet + mô hình vai trò master-slave (không cần cluster) |

## Điều phối lấy PostgreSQL làm nguồn thẩm quyền {#postgresql-authoritative-coordination}

`LeaderElection` hiện sử dụng provider tùy chọn
`@omnitron-dev/titan-database/coordination`. Một hàng trong
`titan_database_leases` lưu danh tính controller, một incarnation mới cho mỗi
vòng đời tiến trình, một epoch dạng thập phân bền vững và thời điểm hết hạn được
đo bởi PostgreSQL. Migration `016_cluster_lease` tạo bảng này thông qua lớp
facade migration của Omnitron. Provider không tự tạo bảng trong lúc khởi động.

Cơ chế này thay thế cách triển khai bầu chọn ngang hàng (peer-election) trước đây.
`requestVote` và `leaderHeartbeat` không còn là các phương thức RPC nữa. Bên gọi
từ xa không thể tự tuyên bố làm leader, thay đổi term hay ngăn cản quá trình bầu
chọn. Tất cả các phương thức RPC cluster còn lại đều yêu cầu thẩm quyền đã được xác thực.

Việc giành quyền và gia hạn được commit đồng bộ. Các bên tranh quyền được tuần tự
hóa qua cùng một hàng trong cơ sở dữ liệu; việc giải phóng lease sẽ giữ nguyên
epoch thay vì xóa nó đi. Chủ sở hữu mới nhận được epoch cao hơn. Quyền cấp đã hết
hạn không thể gia hạn, và chủ sở hữu cũ không thể giải phóng lease của bên kế nhiệm.
Chuỗi thập phân giúp bảo toàn các giá trị epoch vượt quá phạm vi số nguyên an toàn
của JavaScript.

PostgreSQL cung cấp [chèn dữ liệu có xử lý xung đột](https://www.postgresql.org/docs/current/sql-insert.html),
[khóa hàng](https://www.postgresql.org/docs/current/explicit-locking.html) và
[đồng hồ cơ sở dữ liệu](https://www.postgresql.org/docs/current/functions-datetime.html).
Tất cả các bên tranh quyền phải sử dụng chung một cơ sở dữ liệu có quyền ghi. Chính
sách khôi phục/chuyển đổi dự phòng (recovery/failover) của nó phải bảo toàn các
epoch đã commit. Đây là cơ chế điều phối dựa trên cơ sở dữ liệu, không phải một
quorum Raft độc lập hay một nhật ký lệnh Omnitron được nhân bản.

### Thẩm quyền và rào chắn tác động (effect fencing) {#authority-and-effect-fencing}

Một worker chỉ chấp nhận yêu cầu dừng stack được quản lý sau khi xác minh chữ ký
Ed25519 của controller và đọc lease hiện tại trên node chính (primary) PostgreSQL
có quyền ghi. Kế hoạch đã ký ràng buộc cluster và node đã đăng ký tham gia, project
và stack nguồn, phiên bản owner, các thế hệ ứng dụng (application generations), ID
container bất biến và thời hạn hiệu lực. Worker ghi nhớ epoch cao nhất đã được chấp
nhận trong trạng thái bền vững của mình. Nó kiểm tra lại thẩm quyền giữa các bước
tắt ứng dụng, thu hồi hạ tầng và gỡ bỏ container. Việc mất lease có thể khiến quá
trình dừng chỉ hoàn thành một phần. Hãy kiểm tra kết quả trên từng node và lấy một
kế hoạch mới từ leader hiện tại trước khi tiếp tục. Công việc đã được chấp nhận trước
khi chuyển giao vẫn có thể chạy xong. Node không thể liên lạc sẽ giữ trạng thái chưa
được xác nhận.

Hãy sử dụng `PostgresLeaseStore.withLease` cho các tác động nằm trong cùng một giao
dịch PostgreSQL. Giao thức bên nhận hỗ trợ `stack.stop` và `stack.resume-installed`.
Quá trình khôi phục gắn kết lần dừng node cuối cùng, các thế hệ ứng dụng, bản phát
hành được giữ lại, cấu hình khởi chạy và vị trí đặt (placement) vào một thao tác đã
ký mới. Mỗi node kiểm tra lease đang hoạt động trước khi mở owner của mình và trước
khi điều phối từng lượt khởi chạy. Một lượt khởi chạy đã được chấp nhận trước đó có
thể hoàn tất xuyên qua quá trình chuyển giao quyền lãnh đạo. Các lượt khởi chạy sau
đó đòi hỏi thẩm quyền hiện hành. Kế hoạch khôi phục có cửa sổ tiếp nhận kéo dài năm
phút. Các lượt triển khai mới và việc cấp phát hạ tầng cần các adapter bên nhận
riêng biệt. Xem [Tiếp tục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications).
Chuyển đổi dự phòng có trạng thái (stateful failover) còn cần thêm một cơ chế rào
chắn (fence) do dịch vụ dữ liệu thực thi. Xem [các cổng kiểm soát phát hành](./release-readiness.md).

Controller giới hạn độ tươi mới cục bộ tính từ thời điểm **trước** khi gửi yêu cầu
cơ sở dữ liệu, sử dụng thời gian đơn điệu (monotonic time) và một cơ chế bảo vệ hết
hạn theo đồng hồ thực (wall-clock) cho trường hợp máy chủ bị tạm ngưng (suspension).
Một phản hồi bị trễ không thể bắt đầu một vòng đời đầy đủ mới. Lỗi cơ sở dữ liệu,
mất gia hạn hoặc xác nhận hết hạn sẽ đưa controller trở thành follower. Các yêu cầu
đang chờ xử lý không thể khôi phục quyền leader cho nó sau khi tắt hoặc sau lệnh từ
bỏ quyền (step-down) do người vận hành yêu cầu.

### Đăng ký controller hoặc worker tham gia cụm {#enroll-a-controller-or-worker}

Áp dụng migration `016_cluster_lease` của Omnitron vào cơ sở dữ liệu thẩm quyền dùng
chung. Cấu hình biến môi trường dịch vụ daemon với `OMNITRON_CLUSTER_DATABASE_URL`.
Cấp cho các controller quyền `SELECT`, `INSERT` và `UPDATE` trên bảng
`titan_database_leases`. Các worker chỉ cần quyền `SELECT`. Kết nối từ xa yêu cầu
`sslmode=verify-full`. Sử dụng chính sách chuyển đổi dự phòng cơ sở dữ liệu bảo toàn
được các thao tác ghi lease đã được xác nhận.

Thiết lập các trường sau trong tệp `$OMNITRON_HOME/config.json` riêng của instance.
Sử dụng cùng một cluster ID trên tất cả các thành viên tham gia và một recipient ID
duy nhất, ổn định cho mỗi bản cài đặt. Ghim `nodeId` tương ứng của từng đích trong
cấu trúc liên kết stack của nó. Địa chỉ của một node có thể thay đổi độc lập với
danh tính đã tiếp nhận lượt phân bổ.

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
Các controller cũng cần một danh tính fleet cục bộ để tham gia bầu chọn. Trạng thái
đăng ký bền vững của worker sẽ từ chối khi thiếu cấu hình hoặc khi có danh tính khác
lúc khởi động lại. Các fleet thông thường chỉ có một controller có thể sử dụng chế độ
tắt mặc định.

## Dịch vụ RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Phương thức | Quyền hạn | Tác động |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin hoặc dịch vụ control-plane | Cơ chế điều phối, lý do thẩm quyền, epoch, leader quan sát được và độ tươi mới của lease |
| `stepDown()` | administrator | Tự hạ cấp cục bộ, giải phóng epoch hiện tại và đợi một chu kỳ lease trước khi cạnh tranh lại |
| `isLeader()` | viewer/operator/admin hoặc dịch vụ control-plane | Controller này hiện có đang nắm giữ quyền cấp còn hiệu lực đã được xác nhận hay không |

```bash
omnitron cluster status
omnitron cluster step-down
```

Trạng thái bao gồm `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` và các
thao tác bên nhận được backend này hỗ trợ trong `fencedOperations`. Sử dụng
`omnitron --json cluster status` trong tự động hóa. `participant` phân biệt giữa
controller, worker đã đăng ký và daemon độc lập. Worker báo cáo danh tính đã đăng ký
của mình. Một node ngang hàng phiên bản cũ không có dịch vụ chẩn đoán sẽ trả về trạng
thái tham gia không xác định và mã thoát CLI khác 0. Bước kiểm tra trước khi khôi phục
(recovery preflight) kiểm tra riêng các năng lực của process owner và bằng chứng được
lưu giữ. `term` là chuỗi epoch thập phân, hoặc `null` khi chưa quan sát thấy thẩm quyền
nào. Một quan sát đã hết hạn sẽ không có `leaderId`. Trường `votedFor` trước đây đã bị
xóa. CLI báo cáo cùng thông tin thẩm quyền và lý do như được trả về cho phần chẩn đoán
node trên Console.

Nếu không thể xác nhận việc giải phóng lease, thao tác step-down sẽ báo lỗi; controller
cục bộ vẫn bị hạ cấp và lease trong cơ sở dữ liệu hết hạn bình thường. Nó không bao
giờ khẳng định rằng một controller khác đã tiếp quản. Việc tắt tiến trình cũng làm mất
hiệu lực các kết quả giành quyền/gia hạn đang chờ xử lý trước khi giải phóng thẩm quyền.

### Ranh giới nâng cấp {#upgrade-boundary}

Hãy chuẩn bị phần mở rộng schema bổ sung và giữ lại một artifact khôi phục (rollback)
đã được xác minh trước khi thay thế backend. Các tiến trình master/slave hiện có không
cần bật điều phối cluster. Không trộn lẫn các controller bầu chọn ngang hàng cũ và các
controller dùng lease trong cùng một control plane đang bật: hãy tắt cơ chế bầu chọn cũ
trên tất cả các thành viên tham gia trước khi đưa chế độ điều phối mới vào hoạt động.
Riêng thay đổi này không tự động chuyển dịch các workload đang chạy và cũng không chứng
minh rằng việc chuyển đổi dự phòng có trạng thái là an toàn.

## Đồng bộ cấu hình — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon tạo một trình theo dõi mã băm cấu hình khi quá trình khởi động cluster thành công
trên một controller. Trình theo dõi này cung cấp các hàm trợ giúp để so sánh và đồng bộ
hóa. Việc phân phối tự động các tệp ecosystem giữa các controller không được gắn vào quá
trình khởi động daemon. Hãy cấp phát độc lập các khai báo đã được rà soát trên từng controller.

## Dịch vụ RPC `OmnitronFleet` — danh mục node {#omnitronfleet-rpc-service--node-inventory}

Khác với cluster, fleet là một tập hợp bất kỳ các node đã đăng ký; chúng không cần bầu chọn leader.

| Phương thức | Quyền hạn | Tác động |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Tất cả các fleet node đã đăng ký |
| `getNode({nodeId})` | viewer | Một node theo ID |
| `getSummary()` | viewer | Trạng thái sức khỏe tổng hợp, số lượng |
| `registerNode(registration)` | operator | Thêm một node vào fleet |
| `removeNode({nodeId})` | operator | Gỡ bỏ |
| `setRole({nodeId, role})` | operator | Nâng cấp / hạ cấp vai trò |
| `drainNode({nodeId})` | operator | Rút (drain) các workload khỏi node này |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:            string;
  hostname:      string;
  address:       string;
  port:          number;
  role:          'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:        'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat: string | null;
  metadata:      Record<string, unknown> | null;
  apps?:         string[];
  createdAt:     string;
}
```

### Trạng thái hoạt động (liveness) của fleet {#fleet-liveness}

Bộ lập lịch (scheduler) của master cập nhật hàng đã đăng ký của chính nó theo chu kỳ kiểm
tra sức khỏe đã cấu hình. Trạng thái sức khỏe và kết nối từ xa đến từ các lượt kiểm tra
đối với những node đã đăng ký và các quan sát qua mesh đã được xác thực. Một bên gọi không
thể cập nhật trạng thái hoạt động của một node bất kỳ bằng cách cung cấp ID của node đó.

Ngưỡng phát hiện ngoại tuyến của fleet được điều khiển bởi
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(mặc định `90_000 ms`).

## `OmnitronNodes` — quản lý node mở rộng {#omnitronnodes--extended-node-management}

Dịch vụ fleet nắm giữ sổ đăng ký trạng thái trực tiếp (live registry); `OmnitronNodes` nắm
giữ **danh mục đã đăng ký** (các node đã khai báo, thông tin xác thực SSH, lịch sử sức khỏe).
Chúng có phần giao nhau nhưng phục vụ các mục đích khác nhau.

Các nhóm phương thức chính:

- **Danh mục (Inventory)**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Kết nối (Connectivity)**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Lịch sử (History)**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Cấu hình kiểm tra (Check config)**: `getCheckConfig`, `setCheckConfig`
  (thời gian chờ ping/SSH/omnitron).

### Thanh thời gian hoạt động (uptime bars) {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` trả về dữ liệu sức khỏe lịch sử
được gom nhóm theo các phân đoạn thời gian. Ứng dụng web sử dụng dữ liệu này cho các
thanh mức độ sẵn sàng màu xanh/vàng/đỏ.

| Tham số | Giá trị mặc định (phương thức RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 phút mỗi phân đoạn) |

Mỗi phân đoạn báo cáo tỷ lệ thời gian hoạt động của ping / omnitron dưới dạng giá trị
phần trăm từ `0.0–1.0`. (Worker theo dõi sức khỏe của daemon lưu giữ một cửa sổ thời
gian dài hơn — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — nhưng các thông số
đó chi phối việc lưu trữ kết quả kiểm tra, chứ không phải cửa sổ mặc định của phương thức này.)

## Đồng bộ trạng thái — dịch vụ `OmnitronSync` {#state-sync--omnitronsync-service}

Cơ chế sao chép master-slave. Các slave thu thập cục bộ metrics, logs, traces và sự kiện cảnh báo. Master kéo theo từng lô qua kết nối Netron đã xác thực mỗi 15 giây, nạp dữ liệu vào, sau đó xác nhận các ID đã chấp nhận, trùng lặp hoặc bị loại bỏ tường minh. Các mục thất bại sẽ giữ nguyên trạng thái chờ xử lý.

| Phương thức | Tác dụng |
| ------ | ------ |
| `drainBuffer({limit?})` | Phía slave: kéo dữ liệu đang chờ mà không cần đợi đồng bộ định kỳ |
| `ackDrained({ids, receipt?})` | Giải phóng các ID một cách nguyên tử và ghi nhận kết quả đã commit, đã loại bỏ hoặc chưa xác minh |
| `getSyncStatus()` | Số byte/độ trễ hàng đợi đo được, lịch sử biên nhận bền vững, tiến trình liên tục và các mất mát đã ghi nhận |

Đối với lịch sử được lưu giữ, hãy dùng `readUnverifiedMetrics` và `acknowledgeReconciliation` thông qua [đối soát trên controller](#reconcile-historical-metric-receipts). Các phương thức chỉ dành cho máy `issueAlertDrill` và `inspectAlertDrill` cung cấp phần xử lý phía worker của [diễn tập gửi cảnh báo](./observability.md#alert-drill).

### Thông tin xác thực kết nối {#connection-credentials}

Đối với các node đã đăng ký, controller luôn mở một SSH tunnel qua Xec tới daemon và chỉ gửi bearer token tới trình lắng nghe loopback dạng số. Chỉ riêng một cổng TCP công khai có thể kết nối được thì chỉ cho phép kiểm tra liveness probe. Trình quay số mesh tích hợp sẽ cấp một thông tin xác thực `service_role` có thời hạn năm phút cho mỗi node. Nó tự động gia hạn thông tin xác thực đó trên cùng một peer Netron 30 giây trước khi hết hạn, gộp các lời gọi đồng thời và các lần đọc heartbeat. SSH tunnel và các tác vụ đang chạy vẫn được giữ nguyên. Node sẽ tự kiểm tra độc lập danh tính đã ký và thời hạn của nó trên mỗi lần gọi.

Việc gia hạn thông tin xác thực có thời hạn tối đa mười giây. Nếu thất bại, tác vụ đang chờ sẽ không được gửi đi và hệ thống sẽ kết nối lại bằng thông tin xác thực mới; quá trình này không phát lại một thao tác thay đổi trạng thái ứng dụng. Chữ ký bị từ chối sẽ xóa bí mật ký của node đang được lưu đệm, trong khi lỗi quá thời gian truyền tải sẽ không kết luận rằng bí mật bị sai. Trạng thái mesh công khai `credentialExpiresAt`, `credentialRefreshedAt` và `lastCredentialError`, không kèm theo dữ liệu thông tin xác thực nhạy cảm. CLI và Console phân biệt rõ danh tính đã hết hạn với một kết nối đã xác thực hoạt động bình thường.

Hãy cập nhật master trước các node khi áp dụng thời hạn token theo từng lần gọi: các master cũ hơn không thể gia hạn danh tính của một peer đã tiếp nhận. Một trình quay số tùy chỉnh có thể cung cấp `refreshCredential` và `expiresAt`; thông tin xác thực không thể gia hạn đòi hỏi phải tạo kết nối mới sau khi hết hạn. Một kết nối thuần không xác thực có thể kiểm tra liveness nhưng không thể thực hiện sao chép.

Xác thực mesh yêu cầu daemon từ xa phải xác nhận một thực thể `service_role` với thời hạn hữu hạn. Lệnh ping chứng minh khả năng kết nối mạng. Việc đọc phiên bản phát hành để tiếp nhận, thăm dò outbox và gửi lệnh đều yêu cầu peer đã được xác thực. Nếu nhiều ID node đã đăng ký cùng trỏ tới một địa chỉ daemon, địa chỉ đó sẽ không khả dụng cho việc điều khiển cho đến khi việc đăng ký được làm rõ ràng, không còn mơ hồ.

Quá trình triển khai stack sử dụng cùng host daemon, cổng và ID node tùy chọn đã đăng ký như trong mesh. Lỗi registry hoặc trust-store sẽ dừng việc triển khai trước khi gửi lệnh qua SSH.

Để khởi tạo SSH ban đầu, hãy so sánh dấu vân tay host quan sát được với một bản sao đáng tin cậy độc lập trước khi phê duyệt. Hệ thống tự động hóa sử dụng pin đã đăng ký khớp chính xác với host, cổng SSH và người dùng. Nếu không có pin, Xec yêu cầu phải có sẵn một mục khớp trong tệp `known_hosts` của tài khoản controller. Một máy mới cần có quyết định tin cậy tường minh trước khi có thể nhận thông tin xác thực. [Kiểm tra và phê duyệt host key.](./terminal.md#verify-the-host-before-connecting)

### Cấu hình đồng bộ — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Được thiết kế cho cơ chế sao chép **nhất quán cuối cùng (eventually consistent)**:
- Các slave lưu đệm những danh mục dữ liệu đã bật trong SQLite WAL cục bộ với chế độ `synchronous=FULL`. Ngân sách byte được cấu hình có thể đẩy bỏ các mục chưa gửi cũ nhất; các mất mát này đều được ghi nhận.
- Quá trình master kéo dữ liệu tiếp tục lại sau khi kết nối lại và xác thực thành công; các mục thất bại vẫn nằm trong bộ đệm.
- Thử kết nối lại sử dụng thuật toán exponential backoff; các tiến trình ứng dụng vẫn tiếp tục chạy độc lập.
- Các lô dữ liệu có tính lũy đẳng — an toàn để thử lại.
- Xử lý xung đột: dấu thời gian của master thắng đối với cấu hình; dữ liệu từ slave chỉ được ghi nối thêm (append-only).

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

Nếu master ngoại tuyến, các ứng dụng trên slave vẫn tiếp tục chạy độc lập. Cơ chế sao chép giữ lại dữ liệu tối đa theo ngân sách bộ đệm đã cấu hình. Khi master hoạt động trở lại, dữ liệu đang chờ sẽ được rút cạn trong các lượt quét tiếp theo; trạng thái đồng thời lưu giữ bằng chứng về mọi mất mát nếu có.

### Đọc tách biệt trạng thái kết nối, tồn đọng và bàn giao {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` và trang chi tiết node trên Console sử dụng chung cách diễn giải thông qua điểm vào an toàn cho trình duyệt `@omnitron-dev/omnitron/sync-reading`:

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

Một kênh RPC đang kết nối chỉ chứng minh khả năng liên lạc, không chứng minh việc sao chép đang diễn ra. Cần có trạng thái mới trước khi master báo cáo tiến độ. Hàng đợi trống nghĩa là đã rút cạn; một xác nhận gần đây cùng hàng đợi mới phát sinh nghĩa là đang theo kịp. Dữ liệu chờ đã cũ nghĩa là đang đuổi kịp, và hàng đợi không có xác nhận gần đây nghĩa là đang bị trễ. Thời lượng được đo trực tiếp trên node nguồn để độ lệch đồng hồ giữa các host không tạo ra độ trễ ảo.

Các node mới báo cáo chính xác số byte payload UTF-8. `bufferSize` bao gồm các payload đang chờ; `retainedBufferSize` còn bao gồm các mục đã giải phóng đang chờ theo chính sách lưu giữ. Cả hai giá trị này đều không phải là kích thước tệp của SQLite, các chỉ mục hay tệp WAL trên hệ thống tệp. Một bản ghi đơn (singleton) được duy trì bởi các trigger giao dịch kết hợp tìm kiếm theo chỉ mục giúp cung cấp trạng thái mà không cần quét toàn bộ hàng đợi ở mỗi lần thăm dò. Các lược đồ cũ sử dụng phương án dự phòng đo lường trực tiếp.

Đối tượng `evidence` tùy chọn được bảo toàn qua các lần thay thế daemon và chu kỳ lưu giữ thông thường:

| Trường | Ý nghĩa |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Phạm vi của lịch sử được ghi nhận; không suy diễn bảo đảm cho dữ liệu trước đó |
| `producedThrough` | Số thứ tự cục bộ cao nhất được tạo ra trong bộ đệm này |
| `releasedThrough` | Chuỗi thứ tự liên tiếp không còn ở trạng thái chờ; có thể bao gồm các mục bị loại bỏ hoặc bị đẩy bỏ |
| `committedThrough` | Chuỗi biên nhận payload bền vững liên tiếp tính từ `firstTrackedId`; dừng lại khi gặp mục đang chờ, chưa xác minh hoặc bị mất |
| `committedRows` | Các mục được xác nhận bởi lần commit cơ sở dữ liệu ban đầu hoặc quá trình đối soát gắn với payload sau đó |
| `discardedRows` | Các mục bị từ chối vĩnh viễn đã được giải phóng sau khi ghi nhận việc từ chối |
| `unverifiedRows` | Các mục đã giải phóng nhưng không có bằng chứng payload bền vững |
| `evictedRows` | Các mục chưa được gửi đi đã bị xóa do giới hạn bộ đệm cục bộ |
| `lastCommittedAt`, `lastLossAt` | Dấu thời gian được lưu bền vững cho các lần commit đã xác nhận và các mất mát đã biết |
| `reconciliation` | Các giá trị `verifiedRows`, `restoredRows`, `lastReconciledAt` phát sinh sau này và phạm vi bằng chứng (`master` hoặc `source`) |

Giá trị `unverifiedRows` bằng 0 bao phủ kỷ nguyên (epoch) được ghi nhận này tính từ `firstTrackedId`. Các hàng cũ hơn trong bộ đệm có thể có `syncOutcome = NULL` vì bộ tiếp nhận của chúng có từ trước khi cơ chế hạch toán biên nhận ra đời. Sự thiếu vắng đó không khẳng định dữ liệu đã được lưu bền vững hay bị mất; chúng nằm ngoài ranh giới đối soát này và không được âm thầm chứng thực.

Các trường số thứ tự này là chuỗi ký tự nhằm bảo toàn độ chính xác của số nguyên. Ranh giới nằm trước mục được theo dõi đầu tiên có nghĩa là chưa có biên nhận liên tiếp nào được chứng minh. Các bộ đếm áp dụng cho kỷ nguyên theo dõi đã nêu. Các mất mát vẫn hiển thị ngay cả khi hàng đợi trở nên trống; việc khởi động lại hay lượt dọn dẹp theo chính sách lưu giữ không được xóa chúng.

Master lưu bền vững kết quả của mỗi biên nhận trong cùng một giao dịch với dữ liệu của nó. Phản hồi bị mất hay lô dữ liệu gửi lặp lại vẫn giữ nguyên kết quả đó: một mục đã loại bỏ trước đây không bao giờ biến thành một bản sao đã commit. Nếu việc ghi nhận loại bỏ thất bại, phía nguồn sẽ giữ mục đó ở trạng thái chờ. Bắt đầu từ migration `015_persistent_metrics`, các metrics được ghi thông qua adapter PostgreSQL của Titan ngay trong cùng giao dịch đó. Do đó, các biên nhận thành công chứng minh rằng cả payload lẫn bản ghi sổ cái của nó đều đã được commit. Dấu thời gian đo lường gốc và node nguồn đã xác thực đều được bảo toàn.

Trên các slave daemon đã cập nhật, adapter SQLite của Titan ghi lịch sử biểu đồ và outbox sao chép trong cùng một giao dịch. Lỗi ghi outbox sẽ rollback cả hai; các lần thử lại với cùng ID mẫu sẽ không đưa các bản sao trùng vào hàng đợi. Cơ chế này thay thế watermark thăm dò trước đây vốn có thể bỏ sót các mẫu đến trễ. Chính sách lưu giữ biểu đồ không bao giờ xóa các mục outbox chưa được gửi đi.

Các `unverifiedRows` trong lịch sử không tự động được nâng cấp trạng thái khi nâng cấp phần mềm. Một đích đến lưu trong bộ nhớ trước đây có thể đã nhận giá trị mà không lưu bền vững các mẫu gốc của chúng. Các node cũ hơn có thể nhận các biên nhận bền vững mới ngay lập tức, nhưng cần bản cập nhật backend của chính chúng để có được outbox cục bộ nguyên tử. Giới hạn bộ đệm và các bộ đếm mất mát đã biết vẫn tiếp tục áp dụng; xem thêm [chẩn đoán lưu trữ bền vững metrics](./observability.md#metric-persistence-and-confirmation).

### Đối soát biên nhận metric lịch sử {#reconcile-historical-metric-receipts}

Sử dụng `omnitron --json node reconcile <node>` để kiểm tra các mục metric đã được giải phóng nhưng vẫn đang được lưu giữ. Thêm `--restore` khi có chủ đích sửa chữa phần lịch sử đã xác định. Các trang được giới hạn theo số mục và số byte, cố định epoch/ranh giới nguồn, và trả về một con trỏ keyset. Hoạt động thu thập và sao chép thông thường vẫn tiếp tục độc lập.

Một mẫu chỉ khớp khi tên metric, ứng dụng, node nguồn, các nhãn, dấu thời gian gốc và giá trị của nó khớp nhau. Các biểu đồ đã lấy mẫu lại không phải là mẫu nguồn chính xác. Việc tái sử dụng một danh tính với nội dung khác sẽ làm giao dịch thất bại. Lịch sử bị thiếu được khôi phục bằng cùng danh tính mẫu ổn định và adapter PostgreSQL của Titan như quá trình nạp dữ liệu thông thường. Việc khôi phục một điểm dữ liệu cũ không thay thế giá trị gauge mới nhất.

Nhật ký `sync_reconciliations` của master ghi lại bằng chứng `present` hoặc `restored` mới, mã băm payload, danh tính mẫu, epoch nguồn, kết quả sổ cái gốc, ID biên nhận và thời gian xác minh. Các mẫu được khôi phục, bằng chứng và bộ đếm tổng hợp được commit cùng nhau. Khẳng định `sync_ingested` gốc được giữ nguyên: việc sửa chữa ngày hôm nay không chứng minh rằng bộ tiếp nhận cũ đã commit dữ liệu tại thời điểm bàn giao ban đầu.

Trên phía nguồn, bằng chứng phải khớp với payload bất biến còn được lưu giữ và epoch. Nhật ký của nó, việc giảm `unverifiedRows` và tăng `committedRows` được commit trong một giao dịch SQLite WAL/FULL duy nhất. Thao tác xác nhận giữ chỗ trình ghi SQLite trước khi đọc ảnh chụp nguồn, nhờ vậy việc nạp dữ liệu trực tiếp đồng thời không thể làm mất hiệu lực của quá trình nâng cấp từ đọc sang ghi bị trì hoãn. `syncOutcome` và `syncedAt` gốc không thay đổi. Các trang bị lặp lại và phản hồi bị mất không thể đếm hoặc khôi phục một mục hai lần. Hãy thử lại cùng con trỏ đó sau khi gặp lỗi; không cần đặt lại hàng đợi hay khôi phục cơ sở dữ liệu. Các danh mục khác, payload đã bị cắt tỉa, mục bị từ chối, nội dung xung đột và epoch khác không thể được chứng thực bằng luồng khôi phục metric này.

Nhật ký tùy chọn này có lịch sử `sync_reconciliation_migrations` được kiểm tra checksum riêng, sử dụng trình chạy migration công khai của Omnitron thông qua Titan/Kysera. Nó thêm hai bảng và giữ nguyên core registry. Một worker đã được rà soát và xây dựng từ cùng mã nguồn có thể đối soát một node cũ song song với daemon đang chạy của nó, mà không làm thay đổi quyền sở hữu ứng dụng hoặc các service unit. Hãy ghim và xác minh worker, sử dụng các phụ thuộc native hiện có của node, và thử mở lại cơ sở dữ liệu của nó bằng runtime cũ hơn trước. CLI thông thường sử dụng RPC và không bao giờ tự ngầm cài đặt worker.

Thao tác khôi phục tuân thủ `monitoring.metrics.historyMaxAge`; dữ liệu đã commit trước đó nhưng bị thiếu sau thời hạn lưu giữ sẽ không bị âm thầm hồi sinh. Một bằng chứng ghi nhận một lần commit trong quá khứ, chứ không bảo đảm lưu giữ payload vô thời hạn hay tính sẵn sàng của bản sao/bản sao lưu. Các nhật ký bằng chứng lưu giữ mã băm và danh tính độc lập với chính sách lưu giữ biểu đồ và hàng đợi, không kèm toàn bộ payload. Khi vẫn còn bất kỳ khoảng trống lịch sử chưa được giải quyết hoặc mất mát đã ghi nhận nào, ranh giới liên tiếp sẽ giữ thái độ thận trọng và có thể dừng ở biên trước đó. Nó chỉ tiến qua vùng chưa chắc chắn đó khi mọi khoảng trống đã được giải quyết và không còn mất mát đã biết nào. CLI và Console phân biệt rõ số lượng đã xác minh/khôi phục với lịch sử chưa giải quyết; một nhật ký bằng chứng không đọc được vẫn là một lỗi chẩn đoán tường minh.

### Lịch sử trước khi có biên nhận bàn giao {#history-before-delivery-receipts}

Dữ liệu trước `firstTrackedId` không có bằng chứng bàn giao bền vững ban đầu. Lệnh `node reconcile` thông thường chủ ý chỉ hoạt động bên trong ranh giới đã được theo dõi. Một quy trình kiểm toán lịch sử lưu giữ riêng biệt có thể xác định những gì hiện đang tồn tại mà không viết lại các xác nhận ban đầu hay đẩy lùi ranh giới đó về sau.

Hãy thực hiện theo thứ tự sau khi khôi phục lịch sử cũ:

1. Lưu giữ các bản chụp nhanh SQLite nhất quán trên các node gốc của chúng trước khi cơ chế lưu giữ hàng đợi xóa thêm bằng chứng. Kiểm kê các bản chụp nhanh cũ hơn và các bản sao lưu PostgreSQL; loại trừ các cơ sở dữ liệu kiểm chứng và các bản ghi kiểm thử smoke-test tổng hợp.
2. Xác minh các định danh nguồn chồng chéo dựa trên toàn bộ nội dung của chúng. Hợp nhất các bản chụp nhanh lặp lại theo chuỗi bộ đệm gốc hoặc UUID nhật ký. Ghi lại mã băm tệp nguồn, giới hạn thời gian chính xác, số lượng hàng và mọi khoảng chuỗi bị thiếu.
3. Kiểm tra các trang có giới hạn đối chiếu với đích đến. Một chỉ số phải khớp với tên, giá trị, dấu thời gian và các nhãn đã chuẩn hóa ban đầu của nó. Một gauge được lấy mẫu lại không phải là phép đo gốc. Các nhật ký SQLite cũ chỉ lưu giữ đến mili-giây thay vì chuỗi micro-giây đã truyền: hãy so sánh ở độ chính xác được lưu giữ, bao gồm tất cả các trường có cấu trúc và số lượng bản ghi bằng nhau.
4. Chỉ khôi phục các bản ghi đủ điều kiện bị thiếu. `reconcileHistoryPage` sử dụng bộ chuyển đổi giao dịch PostgreSQL của Titan; các payload, bằng chứng trang và bộ đếm tiến độ được commit cùng nhau với các thiết lập PostgreSQL bền vững. Giữ rõ ràng giao thức truyền tải đã xác thực, runtime gốc và ngân sách bộ nhớ/trang trong worker bảo trì đã được rà soát. Daemon không bao giờ tự động cài đặt hoặc thực thi ngầm một worker như vậy.
5. Lặp lại phép so sánh nội dung chỉ đọc sau khi khôi phục. Lưu giữ các bản chụp nhanh và báo cáo kiểm toán, bao gồm mọi khoảng chưa được giải quyết hoặc giới hạn về độ chính xác.

Các tệp thô có thể cung cấp thêm những sự kiện không có trong bản chụp nhanh cơ sở dữ liệu. Hãy lưu giữ các tệp gốc trên máy chủ của chúng, bao gồm một khoảng byte cố định đối với các tệp đang hoạt động. Chỉ nhập các bản ghi có dấu thời gian tuyệt đối đáng tin cậy và định danh sự kiện rõ ràng. Kiểm tra cả toàn bộ nội dung có cấu trúc lẫn thời gian và thông điệp của sự kiện hiện có trước khi chèn: sự không khớp về siêu dữ liệu là một trường hợp chưa được giải quyết rõ ràng, không phải là sự cho phép thêm bản sao trùng lặp hoặc ghi đè lên hàng cũ. Giữ các dòng không có ngày tháng và các bản ghi nhiều dòng chưa hoàn chỉnh ở trạng thái lưu trữ; số lượng dòng vật lý không phải là số lượng sự kiện bị mất.

Xung đột thời gian/thông điệp chỉ có thể được giải quyết khi có thêm bằng chứng về định danh. Ví dụ, hai bản ghi vòng đời liền kề có thể nêu các giá trị `workerId` khác nhau tại cùng một mili-giây. Hãy so sánh các dòng gốc, mã băm của chúng và tất cả các trường đã lưu trước khi coi chúng là hai sự kiện riêng biệt. Chỉ riêng một giá trị siêu dữ liệu khác nhau không đủ để kết luận liệu sự kiện đó bị thiếu hay cùng một sự kiện đã bị biến đổi.

Ghi lại một đợt khôi phục đã được rà soát dưới dạng một `HistoryManifest` mới với `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (từ `historyGapDigest`), `evidenceDigest` và một `explanation` ngắn gọn. Tham chiếu phải khớp với một nguồn đã được xác minh trước đó trên cùng một node và danh mục, với số lượng khoảng trống dương đã biết bằng với số lượng dự kiến của nguồn mới. Manifest gốc và các bằng chứng trang vẫn giữ nguyên không đổi. Các số lượng không xác định, dấu vân tay bị thay đổi, các đợt khôi phục cạnh tranh nhau và các bản ghi đã hết hạn không thể khép lại một khoảng trống. Chỉ giao dịch cuối cùng với đầy đủ mọi hàng dự kiến và chuỗi băm chính xác mới công khai bằng chứng khôi phục riêng biệt. Đây là các tác vụ bảo trì đã được rà soát, không phải một RPC mới chấp nhận các cờ giải quyết tùy ý.

`sync_history_sources` lưu trữ các manifest bất biến và tiến độ; `sync_history_pages` lưu trữ các mã băm trang theo thứ tự và kết quả commit. Lịch sử migration có kiểm tra tổng (checksum) riêng biệt của chúng sử dụng trình chạy Omnitron/Titan/Kysera. Các trang tạo thành một chuỗi băm có mã tổng hợp cuối cùng và tổng số hàng phải khớp với manifest nguồn. Phản hồi bị mất có thể phát lại cùng một trang; dữ liệu bị thay đổi, chuỗi bị đứt gãy hoặc định danh xung đột sẽ làm giao dịch thất bại. Một lần nhập một phần vẫn được đánh dấu rõ ràng là một phần. Hoạt động tiếp nhận dữ liệu bình thường, các gauge trực tiếp, bộ đếm nguồn và quyền sở hữu ứng dụng không bị ảnh hưởng.

Kiểm tra mức độ bao phủ bằng `omnitron node check <node>` hoặc mở rộng mục **History before receipts · coverage and gaps** trong phần chẩn đoán node của Console. Cả hai đều đọc cùng một DTO `history`: giới hạn thời gian nguồn, số hàng đã kiểm tra/dự kiến, số lượng hiện có/đã khôi phục, thời gian xác minh, độ chính xác dấu thời gian được lưu giữ và các khoảng trống rõ ràng. Một khoảng trống đã khôi phục sẽ hiển thị phần giải thích, thời gian xác minh và ID nguồn riêng biệt dưới mục `resolved`; các khoảng trống chưa được giải quyết vẫn tiếp tục hiển thị. Một khoảng nguồn đã được xác minh không chứng thực cho lịch sử trước đó. Số lượng hàng bị thiếu chưa xác định vẫn giữ nguyên là chưa xác định; một hàng đợi trống không thể biến nó thành bằng không.

Tuân thủ chính sách lưu giữ đã cấu hình trong quá trình sửa chữa. Quá trình khôi phục chỉ số từ chối các điểm dữ liệu nằm ngoài ngưỡng lịch sử của nó. Các nhật ký bị thiếu nằm ngoài ngưỡng nhật ký đã chọn được tính là `expiredRows` và vẫn nằm trong các kho lưu trữ nguồn được bảo toàn; chúng không bị chèn lại chỉ để rồi lại bị cắt tỉa. Các bằng chứng commit mô tả một cuộc kiểm toán tại một thời điểm cụ thể, chứ không phải sự lưu giữ vĩnh viễn mọi payload. Các bản sao lưu cơ sở dữ liệu có thể chứng minh độc lập các UUID nhật ký hiện có và toàn bộ nội dung của chúng mà không tạo ra bản sao thứ hai trong bảng đang hoạt động.

### Các gói bundle node gốc có thể tái tạo {#reproducible-native-node-bundles}

Chuẩn bị các bản cập nhật daemon gốc song song bên cạnh phiên bản đang chạy. Một gói bundle có chứa `package-lock.json` được cài đặt bằng `npm ci --omit=dev`; trình cài đặt sẽ từ chối mọi thay đổi đối với tệp khóa đó trước khi công bố thư mục ứng viên. Các gói bundle cũ hơn không có tệp khóa vẫn giữ nguyên đường dẫn cài đặt của chúng, nhưng phiên bản của các phụ thuộc bắc cầu không được đóng băng. Hãy đính kèm và xác thực tệp khóa khi chuẩn bị một đợt triển khai hàng loạt có thể lặp lại trên toàn cụm.

Việc cài đặt và kích hoạt được tách riêng. Quá trình cài đặt xác minh mã băm của gói lưu trữ, cài đặt vào một thư mục anh em mới tinh, thực thi CLI của nó và ghi lại cây phụ thuộc thu được. Việc tái sử dụng phiên bản đó sẽ xác minh toàn bộ biên nhận cài đặt của nó. Quá trình này không sửa chữa trực tiếp bản phát hành đang chạy tại chỗ. Các phụ thuộc gốc (native) phải được biên dịch và kiểm thử tương thích với hệ điều hành, kiến trúc và Node runtime của máy đích; một runtime đóng băng trên macOS không phải là gói bundle cho Linux.

Một daemon vẫn đang sở hữu các tiến trình ứng dụng cần được khởi động lại có kiểm soát để thực hiện cập nhật toàn bộ node. Trước tiên, hãy ghi nhận chính xác danh sách các ứng dụng đang chạy và đã dừng, chính sách khởi động dự án, phiên bản framework hiện tại, đơn vị dịch vụ (service unit), trạng thái riêng tư và hàng đợi nhân bản. Mỗi ứng dụng phải khai báo xem các phụ thuộc của nó có độc lập hay không hoặc cung cấp một hợp đồng liên kết framework có thể đảo ngược. Hãy xác minh cả liên kết ứng viên lẫn việc khôi phục liên kết trước đó trên các bản sao cô lập trước khi bảo trì. Bảo toàn các bản phát hành ứng dụng, thông tin xác thực và dữ liệu trong quá trình khôi phục phiên bản cũ (rollback); không bao giờ khôi phục cơ sở dữ liệu nhân bản cũ đè lên các mục được thu thập sau thời điểm sao lưu.

Trước khi kích hoạt, Omnitron đọc các khai báo khởi tạo (bootstrap) trên đĩa của các ứng dụng từng trực tuyến trước đó bằng trình đọc cô lập của bản ứng viên, tệp thực thi Node đang phục vụ, các tham số preload, thư mục làm việc và môi trường riêng tư. Nếu việc đọc thất bại, quá trình chuyển đổi sẽ bị từ chối trước khi bất kỳ tiến trình nào bị dừng hoặc phụ thuộc nào bị liên kết lại; CLI và Console đều nhận được cùng một lỗi nâng cấp. Biến môi trường vẫn nằm lại trên node và không được ghi vào danh sách kiểm kê hay biên nhận khôi phục. Các đường dẫn bootstrap giống nhau chỉ được kiểm tra một lần, các ứng dụng ngoại tuyến không được nhập vào, và các ứng dụng cổ điển vẫn được bảo vệ bởi các hợp đồng liên kết và kiểm tra sức khỏe của chúng. Quá trình đọc có tổng thời hạn là hai phút. Bước này xác thực trình nạp dựa trên các liên kết ứng dụng hiện tại; nó không thay thế cho việc kiểm thử các liên kết ứng viên trên các bản sao cô lập.

Việc đọc khai báo không nhập toàn bộ mọi mô-đun worker. Trước khi chuyển đổi một runtime ứng dụng được cô lập hoặc ghim phiên bản, hãy xác minh toàn bộ đồ thị phụ thuộc npm vật lý của nó cũng như mã băm của các gói và các addon gốc. Một phụ thuộc được khai báo là `process`, `buffer` hoặc `events` là một gói npm mặc dù Node có mô-đun tích hợp sẵn cùng tên; một manifest thay thế bằng mô-đun tích hợp sẵn có thể vượt qua kiểm tra mã băm nhưng lại thất bại khi gặp lệnh import như `process/`. Hãy giữ trình xác minh và bản chụp phụ thuộc của mỗi lượt đăng ký cùng với các tạo phẩm (artifact) của nó, và từ chối các bản chụp không đầy đủ trước khi dừng ứng dụng.

Cập nhật từng node một. Xác minh sức khỏe của mọi ứng dụng đang chạy trước đó, xác thực RPC và tiến độ nhân bản trước khi chuyển sang node tiếp theo. Chỉ riêng một daemon đang chạy là chưa đủ để đáp ứng kiểm tra này. [Quy trình bàn giao backend](./backend-handoff.md) chỉ khả dụng sau một quá trình chuyển đổi chủ sở hữu thường trú (resident-owner) được chuẩn bị riêng; một bản nâng cấp gói bundle thông thường không âm thầm thay đổi quyền sở hữu tiến trình hoặc tài khoản hệ thống.

### Nâng cấp cuốn chiếu và thay thế cơ sở dữ liệu {#rolling-upgrades-and-database-replacement}

Nâng cấp master và các node một cách độc lập. Các master mới đính kèm một biên nhận có phiên bản với `committedIds` và `discardedIds`; các node cũ sẽ bỏ qua trường bổ sung này. Các node mới vẫn chấp nhận các xác nhận cũ và ghi nhận chúng ở trạng thái chưa xác minh. Một worker chỉ đẩy dữ liệu tới một bộ thu tùy chỉnh cần phải hỗ trợ cơ chế kéo có xác thực trước khi nâng cấp bộ điều khiển của nó. Hãy kiểm tra trạng thái mesh mới và một biên nhận mới trước khi tiếp tục triển khai sang bước tiếp theo.

Các ID đang chờ xử lý hiện có được giữ nguyên không đổi trong quá trình migration SQLite. Các mục mới được nối thêm sử dụng một epoch bộ đệm ngẫu nhiên bền vững và số thứ tự trên đường truyền. Do đó, một cơ sở dữ liệu cục bộ mới không thể xung đột với các ID của cơ sở dữ liệu trước đó trong sổ cái của master. Một biên nhận từ epoch khác sẽ bị từ chối. Việc khôi phục một bản chụp nhanh cơ sở dữ liệu không tương đương với việc tạo một cơ sở dữ liệu mới: hãy khôi phục toàn bộ trạng thái của nó cùng nhau và phối hợp phát lại với master. Không sao chép bảng hoặc đặt lại chuỗi thủ công.

Bằng chứng SQLite sử dụng trình chạy migration công khai của Omnitron, được hỗ trợ bởi Titan và Kysera. Các thay đổi lược đồ và lịch sử migration được commit cùng nhau. Quá trình migration mang tính bổ sung và không có cơ chế rollback tự động mang tính phá hủy. Các master cũ hơn có thể xác nhận các lô dữ liệu của node mới, nhưng biên nhận của chúng vẫn ở trạng thái chưa xác minh. Sau khi một node bắt đầu phát ra các ID có gắn epoch, việc hạ cấp tệp nhị phân của nó đòi hỏi một kế hoạch tương thích rõ ràng: một bộ tạo cũ hơn sẽ quay lại dùng ID dạng số và có thể gửi lại một mục đang chờ xử lý dưới một khóa sổ cái khác. Các kiểm tra tương thích của backend bao gồm cả sổ đăng ký migration của master và node cục bộ. Migration `014_replication_receipts` của master đánh dấu các kết quả lịch sử là chưa xác minh vì không thể suy luận đáng tin cậy các bản ghi đã loại bỏ trước đó. Sổ cái khử trùng lặp có cửa sổ lưu giữ giới hạn; nó không phải là một kho lưu trữ xử lý chính xác một lần (exactly-once) vô thời hạn.

## Triển khai bản cập nhật hệ thống Linux {#linux-system-delivery}

Một máy chủ Linux đã đăng ký có thể nhận operator đạt chuẩn và host plan
trong khi các dịch vụ hiện tại vẫn tiếp tục chạy. Hãy coi việc phân phối và
kích hoạt là hai bước phê duyệt riêng biệt. Sử dụng tài khoản quản trị viên
và lưu giữ các inbox ID gốc, manifest digest cùng các bản đánh giá cho từng
máy chủ.

| Giai đoạn | Lệnh | Bằng chứng cần lưu giữ |
| --- | --- | --- |
| Xác định máy chủ | `omnitron fleet rollout delivery-recipient <node>` | Bản đăng ký quản trị đã ghim. Lệnh này đọc bản ghi trên controller mà không liên hệ với node. |
| Tiếp nhận gói lưu trữ receiver | `omnitron fleet rollout import-receiver-catalog <directory>` | Bản đánh giá catalog cục bộ của gói lưu trữ gốc và bằng chứng thẩm định độc lập. |
| Liên kết receiver | `omnitron fleet rollout import-receiver <binding>` | Inbox ID cục bộ và manifest cho bên nhận đã chọn. |
| Cài đặt receiver | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` trả về một digest. `install` và `inspect` yêu cầu digest đó cùng với manifest gốc. Quá trình cài đặt không làm thay đổi lựa chọn runtime hiện tại. |
| Nhập operator hoặc plan | `omnitron fleet rollout delivery-import <binding>` | Một inbox cục bộ và manifest riêng biệt cho mỗi lần phân phối. |
| Phân phối các đầu vào | `omnitron fleet rollout delivery <operation> <inboxId>` | Giữ lại digest bên nhận từ `review`. Sử dụng nó cho `operator` hoặc `plan` và cho các lệnh `inbox-status` hoặc `inspect` sau này. |
| Đánh giá quá trình chuyển đổi | `omnitron fleet rollout system-transition prepare <inboxId>` | Sử dụng inbox của **plan**, manifest của nó, bản đánh giá bên nhận và phiên bản lựa chọn gốc. Kiểm tra các stack được trả về cũng như số lượng ứng dụng và container trước khi phê duyệt. |

Đây là tên các lệnh. Sử dụng `--help` của CLI đã ghim để xem các đầu vào bắt buộc.
Chỉ thao tác `apply` của quá trình chuyển đổi mới có thể yêu cầu thực hiện chuyển
đổi đã được đánh giá. Cả `apply` và `recover` đều yêu cầu digest chuẩn bị gốc
trong `--review`, bên cạnh digest bên nhận trong `--recipient-review`.

**Nếu phản hồi bị mất**, hãy giữ nguyên inbox đó. Đối với cài đặt receiver,
sử dụng `receiver inspect`. Đối với phân phối thụ động, so sánh
`delivery inbox-status` với `delivery inspect`. Đối với quá trình chuyển đổi,
kiểm tra các biên nhận của instance và operator gốc trước khi cân nhắc khôi phục.
Việc gửi thêm một yêu cầu apply khác có thể làm gián đoạn quá trình chuyển đổi
đang diễn ra.

### Nơi máy chủ tiếp quản {#linux-host-operations}

Trên bên nhận, `omnitron service system-delivery` kiểm tra endpoint, tài khoản
và instance vật lý đã đăng ký trước khi nhận tệp. `omnitron service system-transition`
giám sát quá trình chuyển đổi cặp systemd đã được đánh giá. Quá trình đối soát
phía máy chủ có thể kiểm tra một thao tác bị gián đoạn. Khởi động tiến (forward boot)
sau khi thay thế bên ngoài yêu cầu một digest `review-forward` riêng biệt.
`omnitron service system-transition-worker` là một worker ẩn được khởi chạy bởi
cơ chế chuyển đổi. Không gọi lệnh này thủ công.

Xem [hướng dẫn nâng cấp máy chủ 0.4.43](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md)
để biết các đầu vào thẩm định, điều kiện tiếp nhận và quy trình khôi phục.

## Mô hình đa vùng {#multi-region-patterns}

Sử dụng một cluster ID và cơ sở dữ liệu thẩm quyền riêng biệt cho mỗi vùng
độc lập. Một control plane duy nhất xuyên vùng yêu cầu mọi thành phần tham gia
phải kết nối được đến cùng một primary có quyền ghi trong giới hạn thời gian thuê
(lease budget). Các node được quản trị độc lập có thể sử dụng danh mục fleet và
nhân bản mà không cần tham gia vào một cluster.

## Mất kết nối và chuyển đổi dự phòng cơ sở dữ liệu {#connectivity-loss-and-database-failover}

Một controller bị phân tách mạng sẽ mất thẩm quyền sử dụng được khi việc gia hạn
thất bại hoặc thời hạn cục bộ kết thúc. Một worker không thể đọc từ primary có
thẩm quyền sẽ từ chối hiệu lực dừng mới. Một standby chỉ có quyền đọc không thể
cấp phép lệnh dừng. Sau khi khôi phục cơ sở dữ liệu, hãy so sánh lịch sử lease đã
khôi phục với các epoch được bên nhận chấp nhận. Một epoch cũ hơn hoặc một
incarnation xung đột ở cùng một epoch đòi hỏi phải đối soát lại. Giữ nguyên các
application owner hiện có và kiểm tra các biên nhận của node trước khi thử lại
một thao tác dở dang.

## Vận hành {#operations}

| Mục tiêu | Lệnh |
| ---- | ------- |
| Kiểm tra trạng thái cluster | `omnitron cluster status` |
| Nhường quyền leader hiện tại (quản trị viên) | `omnitron cluster step-down` |
| Đăng ký một node | `omnitron node add --name N --host H ...` |
| Kiểm tra tất cả các node | `omnitron node check` |
| Rút tải (drain) một node | `omnitron --json` sau đó gọi `OmnitronFleet.drainNode` (chưa có lệnh CLI tắt) |
| Kết nối từng node | `omnitron node check <id>` |
| Diễn tập gửi cảnh báo | `omnitron node alert-drill <node> [--reconnect]` |
| Đối soát chỉ số worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Trạng thái fleet | `omnitron fleet status` |
| Tình trạng hoạt động fleet | `omnitron fleet health` |
| Chỉ số fleet | `omnitron fleet metrics` |

## Các phản mẫu cần tránh {#anti-patterns}

- **Coi leader đã quan sát được là giấy phép cho một hiệu lực về sau.** Cần yêu cầu
  epoch hiện tại tại giao dịch cơ sở dữ liệu hoặc tại bên nhận từ xa.
- **Dùng các cơ sở dữ liệu độc lập cho các controller trong cùng một không gian tên điều phối.**
  Tất cả các ứng viên phải sử dụng một cơ sở dữ liệu thẩm quyền có quyền ghi mà
  quá trình khôi phục của nó bảo toàn được các epoch.
- **Trộn lẫn cơ chế bỏ phiếu ngang hàng cũ với lease PostgreSQL.** Chuyển đổi tất cả
  các thành phần tham gia đang bật thông qua một kế hoạch đã được đánh giá trước
  khi tiếp nhận công việc điều phối.
- **Xóa các hàng lease đã hết hạn.** Điều này làm đặt lại các fencing epoch; hãy
  giải phóng quyền sở hữu mà không xóa lịch sử của nó.
- **Chờ pool/khóa không giới hạn.** Cấu hình thời hạn lấy kết nối từ pool hữu hạn;
  các thao tác lease vốn đã giới hạn thời gian câu lệnh SQL và chờ khóa.
- **Coi `OmnitronSync` như RPC độ trễ thấp.** Đây là cơ chế nhân bản theo lô
  với chu kỳ kéo từ master danh nghĩa là 15 giây. Để điều phối liên daemon theo
  thời gian thực, hãy sử dụng RPC trực tiếp tới dịch vụ liên quan.
- **Chỉnh sửa `data/daemon-state.db` của slave và kỳ vọng nó sẽ lan truyền.**
  Slave nằm ở hạ nguồn của cấu hình master. Các chỉnh sửa sẽ bị ghi đè trong
  lần đồng bộ tiếp theo.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md#cluster-subsystem) — vị trí của cluster trong hệ thống
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — các trường cấu hình cluster
