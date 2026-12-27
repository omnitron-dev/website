---
sidebar_position: 9
id: "vi/omnitron/cluster"
slug: "/vi/docs/omnitron/cluster"
title: "Cụm (Cluster) + Fleet"
description: "Omnitron đa node — bầu chọn leader, nhân bản trạng thái, vận hành fleet."
locale: "vi"
canonicalId: "omnitron/cluster"
canonicalSha256: "fbf8aeac9871a062"
---

# Cụm (Cluster) + Fleet {#cluster-fleet}

Khi chạy Omnitron trên nhiều hơn một node, có hai phân hệ
phối hợp chúng: **cluster** (bầu chọn leader, tính nhất quán của
control plane) và **fleet** (danh mục node, truy vấn liên node).

Trang này trình bày cả hai phân hệ. Người vận hành đơn node có thể bỏ qua — không
thành phần nào trong số này chạy nếu không bật `cluster.enabled: true` hoặc
chưa đăng ký các fleet node.

Đã được đối chiếu xác minh với `apps/omnitron/src/cluster/` và
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Để xem phần giới thiệu trực quan về owner, guardian, cấu trúc liên kết node và các thuật ngữ
trong Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Hai vai trò, hai lớp {#two-roles-two-layers}

| Lớp | Khái niệm | ID dịch vụ |
| ----- | ------- | ---------- |
| Cluster | Leader / follower giữa một tập nhỏ các daemon | `OmnitronCluster` |
| Fleet | Danh mục node, tác vụ fleet liên node | `OmnitronFleet`, `OmnitronNodes` |
| Đồng bộ trạng thái | Nhân bản theo lô giữa daemon với daemon | `OmnitronSync` |

Daemon ở chế độ `role: master` đóng vai trò control plane. Daemon ở chế độ
`role: slave` chạy độc lập và đồng bộ ngược về master thông qua
`OmnitronSync`. Cơ chế điều phối cluster tùy chọn theo dõi bên đang giữ lease cơ sở dữ liệu hiện tại thông qua
`OmnitronCluster`; cơ chế này không tự động chuyển giao quyền sở hữu ứng dụng.

## Khi nào dùng thành phần nào {#when-to-use-what}

| Mô hình triển khai | Thành phần sử dụng |
| ----- | --- |
| Một máy đơn lẻ, không cần HA | Không dùng cả hai — mặc định `role: master`, không có cluster |
| Nhiều máy, không có khái niệm leader (mỗi daemon độc lập) | Fleet — đăng ký các node và truy vấn xuyên suốt giữa chúng |
| Nhiều controller cần quan sát quyền hạn dùng chung | Điều phối lease PostgreSQL tùy chọn; các tác động bên ngoài vẫn yêu cầu cơ chế fence ở phía bên nhận |
| Đa vùng (multi-region) với các edge độc lập đồng bộ về một master trung tâm | Fleet + mô hình vai trò master-slave (không cần cluster) |

## Điều phối lấy PostgreSQL làm nguồn thẩm quyền {#postgresql-authoritative-coordination}

`LeaderElection` hiện sử dụng provider tùy chọn
`@omnitron-dev/titan-database/coordination`. Một hàng trong bảng
`titan_database_leases` ghi lại danh tính controller, một incarnation mới
cho mỗi vòng đời tiến trình, một epoch thập phân bền vững và thời điểm hết hạn được đo bởi PostgreSQL.
Migration `016_cluster_lease` tạo bảng này thông qua lớp facade migration của Omnitron.
Provider không tự tạo bảng trong quá trình khởi động.

Cơ chế này thay thế cách triển khai bầu chọn ngang hàng (peer-election) trước đây. `requestVote` và
`leaderHeartbeat` không còn là các phương thức RPC nữa. Bên gọi từ xa không thể tự tuyên bố mình
là leader, thay đổi term hoặc ngăn chặn bầu chọn. Tất cả các phương thức RPC cluster còn lại
đều yêu cầu quyền đã được xác thực.

Việc chiếm quyền (acquisition) và gia hạn (renewal) được commit đồng bộ. Các bên tranh chấp được tuần tự hóa thông qua
cùng một hàng cơ sở dữ liệu; việc giải phóng lease sẽ bảo toàn epoch thay vì xóa bỏ nó.
Chủ sở hữu mới nhận được epoch cao hơn. Quyền cấp đã hết hạn không thể gia hạn, và chủ sở hữu cũ
không thể giải phóng lease của bên kế nhiệm. Chuỗi thập phân giúp bảo toàn các giá trị epoch vượt quá
phạm vi số nguyên an toàn của JavaScript.

PostgreSQL cung cấp [thao tác chèn nhận biết xung đột](https://www.postgresql.org/docs/current/sql-insert.html),
[khóa hàng](https://www.postgresql.org/docs/current/explicit-locking.html) và
[đồng hồ cơ sở dữ liệu](https://www.postgresql.org/docs/current/functions-datetime.html).
Tất cả các bên tranh chấp phải sử dụng cùng một cơ sở dữ liệu có quyền ghi. Chính sách khôi phục/chuyển đổi dự phòng (recovery/failover) của cơ sở dữ liệu đó
phải bảo toàn các epoch đã commit. Đây là cơ chế điều phối dựa trên cơ sở dữ liệu, không phải một
Raft quorum độc lập hay một nhật ký lệnh Omnitron được nhân bản.

### Thẩm quyền và cơ chế fence tác động {#authority-and-effect-fencing}

Một worker chỉ chấp nhận yêu cầu dừng stack được quản lý sau khi xác minh chữ ký Ed25519
của controller và đọc lease hiện tại trên node chính PostgreSQL có quyền ghi.
Kế hoạch đã ký ràng buộc cluster và node đã đăng ký tham gia, project và stack nguồn,
phiên bản owner, các thế hệ ứng dụng, ID container bất biến và thời điểm hết hạn. Worker
ghi nhớ epoch cao nhất đã chấp nhận vào trạng thái bền vững của mình. Nó kiểm tra lại thẩm quyền
giữa các bước tắt ứng dụng, thu hồi hạ tầng và xóa container.
Việc mất lease có thể khiến quá trình dừng chỉ hoàn tất một phần. Hãy kiểm tra kết quả trên từng node và lấy
kế hoạch mới từ leader hiện tại trước khi tiếp tục. Công việc đã được chấp nhận trước khi chuyển giao vẫn có thể
hoàn tất. Node không thể liên lạc sẽ giữ trạng thái chưa xác nhận.

Sử dụng `PostgresLeaseStore.withLease` cho các tác động nằm trong cùng một transaction PostgreSQL.
Giao thức bên nhận hỗ trợ `stack.stop` và `stack.resume-installed`.
Quá trình khôi phục ràng buộc lần dừng node gần nhất, các thế hệ ứng dụng, bản phát hành được giữ lại, cấu hình khởi chạy
và vị trí đặt (placement) vào một thao tác có chữ ký mới. Mỗi node kiểm tra lease đang hoạt động
trước khi mở owner của mình và trước khi điều phối từng lần khởi chạy. Một lần khởi chạy đã được
chấp nhận có thể hoàn tất xuyên qua quá trình chuyển giao quyền lãnh đạo. Các lần khởi chạy sau đó đòi hỏi thẩm quyền
hiện hành. Kế hoạch khôi phục có khung thời gian chấp nhận dài năm phút. Các đợt triển khai mới và việc cấp phát hạ tầng cần các adapter bên nhận
riêng biệt. Xem [Khôi phục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications). Chuyển đổi dự phòng có trạng thái (stateful failover) ngoài ra
còn cần cơ chế fence được thực thi bởi dịch vụ dữ liệu. Xem [các cổng kiểm soát phát hành](./release-readiness.md).

Controller giới hạn độ mới cục bộ tính từ **trước** khi gửi yêu cầu cơ sở dữ liệu, sử dụng
thời gian đơn điệu (monotonic time) cùng cơ chế bảo vệ hết hạn theo đồng hồ thực để xử lý trường hợp máy chủ bị tạm ngưng (suspend). Một phản hồi đến muộn
không thể bắt đầu một vòng đời đầy đủ mới. Lỗi cơ sở dữ liệu, mất gia hạn hoặc xác nhận
quá hạn đều đưa controller trở thành follower. Các yêu cầu đang chờ xử lý không thể khôi phục vai trò leader cho nó
sau khi tắt máy hoặc sau lệnh từ bỏ quyền (step-down) do người vận hành yêu cầu.

### Đăng ký tham gia controller hoặc worker {#enroll-a-controller-or-worker}

Áp dụng migration `016_cluster_lease` của Omnitron lên cơ sở dữ liệu thẩm quyền dùng chung.
Cấu hình biến môi trường dịch vụ daemon với `OMNITRON_CLUSTER_DATABASE_URL`.
Cấp cho các controller quyền `SELECT`, `INSERT` và `UPDATE` trên `titan_database_leases`.
Các worker chỉ cần quyền `SELECT`. Các kết nối từ xa yêu cầu `sslmode=verify-full`.
Sử dụng chính sách failover cơ sở dữ liệu bảo toàn được các thao tác ghi lease đã được xác nhận.

Thiết lập các trường sau trong tệp `$OMNITRON_HOME/config.json` riêng của từng instance.
Sử dụng cùng một cluster ID trên tất cả các thành viên tham gia và một recipient ID ổn định, duy nhất cho mỗi
bản cài đặt. Ghim `nodeId` tương ứng của từng đích trong cấu trúc liên kết stack của nó. Địa chỉ của một node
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

Hai trường thời gian là tùy chọn. Mỗi lease phải bao phủ ít nhất ba chu kỳ
heartbeat. Các controller cũng cần một danh tính fleet cục bộ để tham gia bầu chọn. Trạng thái đăng ký
bền vững của worker sẽ từ chối khi thiếu cấu hình hoặc phát hiện danh tính khác biệt lúc khởi động lại.
Các fleet thông thường chỉ có một controller có thể dùng chế độ tắt mặc định.

## Dịch vụ RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Phương thức | Quyền hạn | Tác dụng |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin hoặc dịch vụ control-plane | Trạng thái điều phối, lý do thẩm quyền, epoch, leader quan sát được và độ mới của lease |
| `stepDown()` | administrator | Tự hạ cấp cục bộ, giải phóng epoch này và đợi một khoảng thời gian lease trước khi tranh chấp lại |
| `isLeader()` | viewer/operator/admin hoặc dịch vụ control-plane | Cho biết controller này hiện có đang nắm giữ quyền cấp mới đã xác nhận hay không |

```bash
omnitron cluster status
omnitron cluster step-down
```

Trạng thái bao gồm `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` và
các thao tác bên nhận được backend này hỗ trợ trong `fencedOperations`.
Hãy dùng `omnitron --json cluster status` trong tự động hóa. `participant` phân biệt giữa
controller, worker đã đăng ký tham gia và daemon độc lập. Worker báo cáo danh tính đã đăng ký
của mình. Một peer phiên bản cũ không có dịch vụ chẩn đoán sẽ trả về trạng thái tham gia không xác định
và mã thoát CLI khác 0. Bước kiểm tra tiền điều kiện khôi phục (recovery preflight) kiểm tra riêng các năng lực của process owner
và bằng chứng được giữ lại.
`term` là chuỗi epoch thập phân, hoặc `null` khi chưa quan sát thấy thẩm quyền nào.
Một quan sát đã hết hạn sẽ không có `leaderId`. Trường `votedFor` trước đây đã bị loại bỏ.
CLI báo cáo cùng thông tin thẩm quyền và lý do như dữ liệu trả về cho phần chẩn đoán node của Console.

Nếu không thể xác nhận việc giải phóng lease, thao tác step-down sẽ báo lỗi; controller cục bộ
vẫn giữ trạng thái bị hạ cấp và lease trong cơ sở dữ liệu sẽ hết hạn bình thường. Nó không bao giờ
khẳng định rằng một controller khác đã tiếp quản. Việc tắt tiến trình cũng làm mất hiệu lực các kết quả chiếm quyền/gia hạn đang chờ xử lý trước khi giải phóng thẩm quyền.

### Ranh giới nâng cấp {#upgrade-boundary}

Hãy chuẩn bị phần mở rộng schema bổ sung và giữ lại một artifact khôi phục (rollback) đã được xác minh
trước khi thay thế backend. Các tiến trình master/slave hiện có không cần bật điều phối
cluster. Không trộn lẫn các controller bầu chọn ngang hàng kiểu cũ và các controller dùng lease
trong cùng một control plane đang bật: hãy tắt cơ chế bầu chọn cũ trên toàn bộ
các thành viên tham gia trước khi cho phép chế độ điều phối mới. Riêng thay đổi này
không tự chuyển các workload đang chạy cũng như không chứng minh rằng việc chuyển đổi dự phòng có trạng thái là an toàn.

## Đồng bộ cấu hình — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon tạo một trình theo dõi mã băm (hash) cấu hình khi cluster khởi động thành công trên một controller.
Trình theo dõi này cung cấp các hàm trợ giúp để so sánh và đồng bộ hóa. Việc tự động phân phối
các tệp ecosystem giữa các controller không được gắn vào quá trình khởi động daemon. Hãy cấp phát độc lập
các khai báo đã được rà soát trên từng controller.

## Dịch vụ RPC `OmnitronFleet` — danh mục node {#omnitronfleet-rpc-service--node-inventory}

Khác biệt với cluster. Fleet là bất kỳ tập hợp các node đã đăng ký nào;
chúng không cần bầu chọn leader.

| Phương thức | Quyền hạn | Tác dụng |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Tất cả các fleet node đã đăng ký |
| `getNode({nodeId})` | viewer | Một node theo id |
| `getSummary()` | viewer | Tình trạng sức khỏe tổng hợp, số lượng |
| `registerNode(registration)` | operator | Thêm một node vào fleet |
| `removeNode({nodeId})` | operator | Xóa |
| `setRole({nodeId, role})` | operator | Thăng cấp / hạ cấp |
| `drainNode({nodeId})` | operator | Rút các workload ra khỏi node này |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:       string;
  hostname: string;
  address:  string;
  role:     'master' | 'slave';
  status:   'online' | 'offline' | 'draining';
  lastSeen: number;
  // ... metadata (CPU/RAM snapshots, app counts)
}
```

### Kiểm tra tính khả dụng của fleet {#fleet-liveness}

Bộ lập lịch của master tự cập nhật hàng đã đăng ký của chính nó theo chu kỳ kiểm tra sức khỏe đã cấu hình. Trạng thái sức khỏe và kết nối từ xa đến từ các lượt kiểm tra đối với các node đã đăng ký và các quan sát mesh đã xác thực. Bên gọi không thể cập nhật trạng thái hoạt động (liveness) của một node bất kỳ chỉ bằng cách cung cấp ID của node đó.

Ngưỡng phát hiện ngoại tuyến (offline) của fleet được điều khiển bởi
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(mặc định `90_000 ms`).

## `OmnitronNodes` — quản lý node mở rộng {#omnitronnodes--extended-node-management}

Dịch vụ fleet nắm giữ sổ đăng ký trực tiếp (live registry); `OmnitronNodes` nắm giữ
**danh mục đã đăng ký** (các node đã khai báo, thông tin xác thực SSH,
lịch sử sức khỏe). Chúng có phần giao nhau nhưng phục vụ các mục đích khác nhau.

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

### Thanh thời gian hoạt động (Uptime bars) {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` trả về
lịch sử sức khỏe được gom nhóm theo các phân đoạn thời gian. Ứng dụng web sử dụng
dữ liệu này để hiển thị các thanh mức độ sẵn sàng màu xanh lá/vàng/đỏ.

| Tham số | Mặc định (phương thức RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 phút mỗi nhóm) |

Mỗi nhóm (bucket) báo cáo thời gian hoạt động của ping / omnitron dưới dạng tỷ lệ
`0.0–1.0`. (Worker theo dõi sức khỏe của daemon lưu giữ cửa sổ dữ liệu
dài hơn — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — nhưng các tham số đó quản lý việc lưu trữ lượt kiểm tra, chứ không phải khung cửa sổ mặc định của phương thức này.)

## Đồng bộ trạng thái — dịch vụ `OmnitronSync` {#state-sync--omnitronsync-service}

Cơ chế nhân bản master-slave. Các slave thu thập cục bộ
metrics, logs, traces và các sự kiện cảnh báo. Master kéo các batch qua
kết nối Netron đã xác thực mỗi 15 giây, nạp (ingest) chúng, rồi xác nhận (acknowledge)
các ID đã chấp nhận, trùng lặp hoặc bị loại bỏ tường minh. Các mục thất bại vẫn ở trạng thái chờ (pending).

| Phương thức | Tác dụng |
| ------ | ------ |
| `drainBuffer({limit?})` | Phía slave: kéo dữ liệu đang chờ mà không đợi đồng bộ định kỳ |
| `ackDrained({ids, receipt?})` | Giải phóng các ID một cách nguyên tử và ghi nhận kết quả đã commit, đã loại bỏ hoặc chưa xác minh |
| `getSyncStatus()` | Dung lượng byte/tuổi hàng đợi đo được, lịch sử biên nhận bền vững, tiến trình liên tục và các tổn thất đã ghi nhận |

Đối với lịch sử còn lưu giữ, hãy sử dụng `readUnverifiedMetrics` và `acknowledgeReconciliation`
thông qua [đối soát trên controller](#reconcile-historical-metric-receipts).
Các phương thức chỉ dành cho máy `issueAlertDrill` và `inspectAlertDrill` cung cấp
phía worker của [diễn tập gửi cảnh báo](./observability.md#alert-drill).

### Thông tin xác thực kết nối {#connection-credentials}

Đối với các node đã đăng ký, controller luôn mở một SSH tunnel Xec tới daemon và chỉ trình bearer token của nó tới trình lắng nghe loopback dạng số. Một cổng TCP công khai có thể truy cập được chỉ cho phép kiểm tra trạng thái sống (liveness probe). Trình quay số mesh tích hợp sẽ cấp một thông tin xác thực `service_role` có thời hạn năm phút cho mỗi node. Nó gia hạn thông tin xác thực đó trên cùng peer Netron trước khi hết hạn 30 giây, gộp các lệnh gọi đồng thời và các lượt đọc heartbeat. SSH tunnel và các tác vụ đang chạy vẫn được giữ nguyên. Node kiểm tra độc lập danh tính đã ký và thời hạn của nó trên mọi lần gọi.

Quá trình gia hạn thông tin xác thực có thời hạn tối đa mười giây. Nếu thất bại, tác vụ đang chờ sẽ không được gửi đi và hệ thống kết nối lại bằng một thông tin xác thực mới; nó không phát lại (replay) một thao tác thay đổi trạng thái ứng dụng. Chữ ký bị từ chối sẽ xóa bí mật ký (signing secret) của node được lưu trong bộ nhớ đệm, trong khi lỗi hết thời gian truyền tải (transport timeout) không kết luận rằng bí mật bị sai. Trạng thái mesh công khai `credentialExpiresAt`, `credentialRefreshedAt` và `lastCredentialError`, mà không để lộ dữ liệu thông tin xác thực. CLI và Console phân biệt danh tính đã hết hạn với một kết nối đã xác thực khỏe mạnh.

Hãy cập nhật master trước các node khi áp dụng thời hạn token theo từng lệnh gọi: các master cũ hơn không thể gia hạn danh tính của một peer đã được chấp nhận. Một trình quay số tùy chỉnh có thể cung cấp `refreshCredential` và `expiresAt`; các thông tin xác thực không thể gia hạn yêu cầu một kết nối mới sau khi hết hạn. Một kết nối thuần không xác thực có thể thăm dò trạng thái sống nhưng không thể nhân bản.

Xác thực mesh yêu cầu daemon từ xa xác nhận một chủ thể `service_role` có thời hạn hữu hạn. Lệnh ping chứng minh khả năng kết nối tới được. Việc đọc phiên bản bản phát hành để xét duyệt tiếp nhận (admission), thăm dò outbox và phát lệnh đều yêu cầu peer đã xác thực. Nhiều ID node đã đăng ký cùng trỏ tới một địa chỉ daemon sẽ khiến địa chỉ đó không khả dụng để điều khiển cho đến khi việc đăng ký được phân định rõ ràng.

Việc triển khai stack sử dụng cùng host daemon, cổng và ID node tùy chọn đã đăng ký như của mesh. Lỗi ở registry hoặc trust-store sẽ dừng quá trình triển khai trước khi gửi lệnh SSH.

Đối với khởi tạo SSH, hãy so sánh dấu vân tay host (host fingerprint) quan sát được với một bản sao tin cậy độc lập trước khi phê duyệt. Tự động hóa sử dụng pin đã đăng ký cho chính xác host, cổng SSH và người dùng đó. Nếu không có pin, Xec yêu cầu một mục khớp sẵn có trong `known_hosts` của tài khoản controller. Một máy mới cần có quyết định tin cậy tường minh trước khi có thể nhận thông tin xác thực. [Kiểm tra và phê duyệt khóa host.](./terminal.md#verify-the-host-before-connecting)

### Cấu hình đồng bộ — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

Được thiết kế cho cơ chế nhân bản **nhất quán cuối cùng (eventually consistent)**:
- Các slave đệm (buffer) các danh mục dữ liệu đã bật trong SQLite WAL cục bộ với `synchronous=FULL`. Hạn mức byte được cấu hình có thể đẩy bỏ (evict) các mục chưa gửi cũ nhất; các tổn thất này đều được ghi nhận.
- Việc kéo dữ liệu của master tiếp tục sau khi kết nối lại có xác thực; các mục thất bại vẫn được giữ trong bộ đệm.
- Thử lại kết nối sử dụng thuật toán lùi theo hàm mũ (exponential backoff); các tiến trình ứng dụng tiếp tục chạy độc lập.
- Các batch có tính lũy đẳng (idempotent) — an toàn khi thử lại.
- Giải quyết xung đột: dấu thời gian của master thắng đối với cấu hình; dữ liệu
  của slave là chỉ nối thêm (append-only).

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

Nếu master ngoại tuyến, các ứng dụng trên slave vẫn tiếp tục hoạt động độc lập. Cơ chế nhân bản
lưu giữ dữ liệu tối đa theo hạn mức bộ đệm đã cấu hình. Khi master hoạt động trở lại, dữ liệu đang chờ
sẽ được rút cạn trong các lượt quét tiếp theo; trạng thái cũng lưu giữ bằng chứng về bất kỳ tổn thất nào.

### Đọc tách biệt trạng thái kết nối, tồn đọng và chuyển phát {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` và trang chi tiết node trên Console sử dụng cùng một cách diễn giải.
Một kênh RPC đang kết nối chứng minh khả năng liên lạc, chứ không phải việc nhân bản. Cần có một trạng thái mới
trước khi master báo cáo tiến trình. Hàng đợi trống là đã rút cạn (drained); một xác nhận gần đây
với hàng đợi mới là đang theo kịp (keeping up). Dữ liệu đang chờ cũ là đang bắt kịp (catching up),
và hàng đợi không có xác nhận gần đây là bị tụt hậu (behind). Khoảng thời gian được đo
trên node nguồn để độ lệch đồng hồ máy chủ không tạo ra độ trễ giả.

Các node mới báo cáo chính xác số byte payload UTF-8. `bufferSize` bao gồm các payload đang chờ;
`retainedBufferSize` cũng bao gồm các mục đã giải phóng đang chờ hết hạn lưu giữ. Cả hai
đều không phải là kích thước tệp hệ thống của SQLite, các chỉ mục hay WAL của nó. Một bản ghi đơn (singleton) được duy trì bởi
các trigger giao dịch cộng với các phép tìm kiếm có đánh chỉ mục cung cấp trạng thái mà không cần quét
toàn bộ hàng đợi ở mỗi lần thăm dò. Các schema cũ sử dụng cơ chế dự phòng có đo lường.

Đối tượng tùy chọn `evidence` tồn tại qua việc thay thế daemon và quá trình lưu giữ thông thường:

| Trường | Ý nghĩa |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Phạm vi lịch sử đã ghi nhận; không suy ra đảm bảo nào cho dữ liệu trước đó |
| `producedThrough` | Số thứ tự cục bộ cao nhất được tạo trong bộ đệm này |
| `releasedThrough` | Chuỗi liên tiếp không còn đang chờ; có thể bao gồm các mục bị loại bỏ hoặc bị đẩy bỏ |
| `committedThrough` | Các biên nhận payload bền vững liên tiếp từ `firstTrackedId`; dừng lại ở mục đang chờ, chưa xác minh hoặc bị mất |
| `committedRows` | Các mục được xác nhận bởi lần commit cơ sở dữ liệu ban đầu hoặc đối soát gắn với payload sau đó |
| `discardedRows` | Các mục bị từ chối vĩnh viễn được giải phóng sau khi ghi nhận việc từ chối |
| `unverifiedRows` | Các mục đã giải phóng nhưng không có bằng chứng payload bền vững |
| `evictedRows` | Các mục chưa gửi bị xóa bởi giới hạn bộ đệm cục bộ |
| `lastCommittedAt`, `lastLossAt` | Dấu thời gian được lưu bền vững cho các lần commit đã xác nhận và tổn thất đã biết |
| `reconciliation` | `verifiedRows`, `restoredRows`, `lastReconciledAt` về sau và phạm vi bằng chứng (`master` hoặc `source`) |

Giá trị `unverifiedRows` bằng không bao phủ epoch đã ghi nhận này tính từ `firstTrackedId`.
Các hàng được đệm cũ hơn có thể có `syncOutcome = NULL` vì trình tiếp nhận của chúng có trước
cơ chế hạch toán biên nhận. Sự vắng mặt đó không khẳng định việc lưu bền vững hay mất mát;
chúng nằm ngoài biên đối soát này và không được âm thầm chứng nhận.

Các trường số thứ tự này là chuỗi, nhằm bảo toàn độ chính xác của số nguyên. Biên
nằm trước mục được theo dõi đầu tiên có nghĩa là chưa có biên nhận liên tiếp nào được chứng minh.
Các bộ đếm áp dụng cho epoch theo dõi đã nêu. Các tổn thất vẫn hiển thị ngay cả khi
hàng đợi trở nên trống rỗng; một lần khởi động lại hoặc lượt dọn dẹp lưu giữ không được xóa bỏ chúng.

Master lưu bền vững kết quả của từng biên nhận trong cùng giao dịch với dữ liệu của nó.
Phản hồi bị mất và batch bị lặp lại vẫn giữ nguyên kết quả đó: một lần loại bỏ trước đó không bao giờ
trở thành bản sao đã commit. Nếu việc ghi nhận loại bỏ thất bại, nguồn vẫn giữ
mục đó ở trạng thái chờ. Bắt đầu từ migration `015_persistent_metrics`, các metric được
ghi thông qua adapter PostgreSQL của Titan trong cùng giao dịch đó. Do đó, các biên nhận thành công
chứng minh cả payload và mục sổ cái của nó đều đã được commit. Dấu thời gian
đo gốc và node nguồn đã xác thực được bảo toàn.

Trên các slave daemon đã cập nhật, adapter SQLite của Titan ghi lịch sử biểu đồ và
outbox nhân bản trong một giao dịch duy nhất. Việc ghi outbox thất bại sẽ hoàn tác (rollback) cả hai;
các lần thử lại với cùng ID mẫu không đưa bản sao trùng lặp vào hàng đợi. Điều này thay thế
mốc watermark thăm dò vốn có thể bỏ sót các mẫu đến trễ. Quá trình lưu giữ biểu đồ không bao giờ xóa
các mục outbox chưa được chuyển phát.

Các `unverifiedRows` lịch sử không được tự động nâng cấp trạng thái bởi một bản nâng cấp. Một đích
trong bộ nhớ (in-memory) cũ hơn có thể đã nhận các giá trị mà không lưu bền vững các mẫu gốc của chúng.
Các node cũ hơn có thể nhận các biên nhận bền vững mới ngay lập tức, nhưng cần
cập nhật backend của riêng chúng để có được outbox cục bộ nguyên tử. Giới hạn bộ đệm và các bộ đếm tổn thất đã biết
vẫn tiếp tục được áp dụng; xem [chẩn đoán lưu trữ bền vững metric](./observability.md#metric-persistence-and-confirmation).

### Đối soát các biên nhận metric lịch sử {#reconcile-historical-metric-receipts}

Sử dụng `omnitron --json node reconcile <node>` để kiểm tra các mục metric đã giải phóng
nhưng vẫn còn được lưu giữ. Thêm `--restore` khi có ý định khôi phục phần lịch sử đã xác định.
Các trang được giới hạn theo số mục và số byte, cố định epoch/biên nguồn, và trả về
một con trỏ keyset. Quá trình thu thập và nhân bản thông thường vẫn tiếp tục độc lập.

Một mẫu chỉ khớp khi tên metric, ứng dụng, node nguồn, các nhãn,
dấu thời gian gốc và giá trị của nó đều khớp. Các biểu đồ đã lấy mẫu lại (resampled) không phải là các mẫu nguồn chính xác.
Việc tái sử dụng một danh tính với nội dung khác sẽ làm giao dịch thất bại. Lịch sử bị thiếu
được khôi phục bằng cùng danh tính mẫu ổn định và adapter PostgreSQL của Titan như
khi nạp dữ liệu thông thường. Việc khôi phục một điểm dữ liệu cũ không thay thế giá trị gauge mới nhất.

Nhật ký `sync_reconciliations` của master ghi lại một bằng chứng `present` hoặc `restored` mới,
hàm băm payload, danh tính mẫu, epoch nguồn, kết quả sổ cái gốc,
ID biên nhận và thời gian xác minh. Các mẫu đã khôi phục, các bằng chứng và bộ đếm tóm tắt
được commit cùng nhau. Xác nhận `sync_ingested` ban đầu được bảo toàn: một lần sửa chữa hôm nay
không chứng minh rằng trình tiếp nhận cũ đã commit dữ liệu tại thời điểm chuyển phát gốc.

Ở phía nguồn, bằng chứng phải khớp với payload bất biến vẫn còn lưu giữ và epoch.
Nhật ký của nó, việc giảm `unverifiedRows` và tăng `committedRows`
được commit trong một giao dịch SQLite WAL/FULL duy nhất. Việc xác nhận sẽ giữ chỗ
trình ghi SQLite trước khi đọc ảnh chụp (snapshot) nguồn, do đó việc nạp dữ liệu trực tiếp đồng thời
không thể làm mất hiệu lực việc nâng cấp từ đọc sang ghi bị trì hoãn. `syncOutcome` và `syncedAt` gốc
không thay đổi. Các trang lặp lại và phản hồi bị mất không thể đếm hoặc khôi phục một mục
hai lần. Hãy thử lại cùng con trỏ đó sau khi thất bại; không cần đặt lại hàng đợi hay khôi phục cơ sở dữ liệu.
Các danh mục khác, các payload đã bị cắt tỉa, các mục bị từ chối, nội dung xung đột
và một epoch khác không thể được chứng nhận bởi luồng khôi phục metric này.

Nhật ký tùy chọn này có lịch sử `sync_reconciliation_migrations` được kiểm tổng (checksum) riêng,
sử dụng trình chạy migration công khai của Omnitron thông qua Titan/Kysera. Nó thêm
hai bảng và giữ nguyên registry cốt lõi. Một worker đã được rà soát xây dựng từ
cùng mã nguồn có thể đối soát một node cũ song song với daemon đang chạy của nó, mà không
thay đổi quyền sở hữu ứng dụng hoặc các service unit. Hãy ghim (pin) và xác minh worker, sử dụng
các phụ thuộc native hiện có của node, và thử mở lại cơ sở dữ liệu của nó với
runtime cũ trước. CLI thông thường sử dụng RPC và không bao giờ cài đặt ngầm một worker.

Quá trình khôi phục tuân thủ `monitoring.metrics.historyMaxAge`; dữ liệu đã commit nhưng bị thiếu
sau thời hạn lưu giữ sẽ không bị âm thầm phục hồi lại. Một bằng chứng ghi nhận một lần commit trong quá khứ, không phải
việc lưu giữ payload vô thời hạn hay tính khả dụng của bản sao/sao lưu. Các nhật ký bằng chứng lưu giữ
hàm băm và danh tính độc lập với quá trình lưu giữ biểu đồ và hàng đợi, không kèm payload
đầy đủ. Khi vẫn còn bất kỳ khoảng trống lịch sử chưa giải quyết hoặc tổn thất đã ghi nhận nào,
biên liên tiếp sẽ mang tính bảo thủ và có thể giữ nguyên ở ranh giới trước đó. Nó
chỉ tiến qua vùng không chắc chắn đó khi tất cả các khoảng trống đã được giải quyết và không còn tổn thất đã biết nào.
CLI và Console phân biệt số lượng đã xác minh/đã khôi phục với lịch sử chưa giải quyết;
một nhật ký bằng chứng không thể đọc được vẫn là một lỗi chẩn đoán tường minh.

### Lịch sử trước khi có biên nhận phân phối {#history-before-delivery-receipts}

Dữ liệu trước `firstTrackedId` không có bằng chứng phân phối bền vững ban đầu. Lệnh `node reconcile` thông thường cố tình chỉ hoạt động trong ranh giới đã được theo dõi. Một cuộc kiểm toán lịch sử lưu giữ riêng biệt có thể xác định những gì hiện đang tồn tại mà không ghi đè các xác nhận ban đầu hay đẩy lùi ranh giới đó về sau.

Hãy thực hiện theo thứ tự sau khi khôi phục lịch sử cũ:

1. Lưu giữ các snapshot SQLite nhất quán trên các node nguồn của chúng trước khi chính sách lưu giữ hàng đợi xóa thêm bằng chứng. Kiểm kê các snapshot cũ hơn và các bản sao lưu PostgreSQL; loại trừ các cơ sở dữ liệu kiểm thử xác thực và các bản ghi smoke-test tổng hợp.
2. Xác minh các định danh nguồn trùng lặp dựa trên toàn bộ nội dung của chúng. Hợp nhất các snapshot lặp lại theo chuỗi buffer ban đầu hoặc UUID nhật ký. Ghi lại mã băm tệp nguồn, mốc thời gian chính xác, số lượng hàng và mọi dải chuỗi bị thiếu.
3. Kiểm tra các trang có giới hạn đối chiếu với đích. Một metric phải khớp với tên, giá trị, dấu thời gian gốc và các nhãn đã chuẩn hóa của nó. Một gauge được lấy mẫu lại không phải là phép đo gốc. Các nhật ký SQLite cũ chỉ lưu giữ độ chính xác đến mili-giây thay vì chuỗi micro-giây đã truyền: hãy so sánh ở độ chính xác được lưu giữ, bao gồm tất cả các trường có cấu trúc và số lượng bản ghi bằng nhau.
4. Chỉ khôi phục các bản ghi đủ điều kiện bị thiếu. `reconcileHistoryPage` sử dụng bộ điều hợp giao dịch PostgreSQL của Titan; payload, bằng chứng trang và bộ đếm tiến trình được commit cùng nhau với các thiết lập PostgreSQL bền vững. Giữ cho lớp truyền tải đã xác thực, runtime native và giới hạn bộ nhớ/trang được khai báo tường minh trong worker bảo trì đã qua rà soát. Daemon không bao giờ tự động cài đặt hay thực thi ngầm một worker nào.
5. Lặp lại quá trình so sánh nội dung ở chế độ chỉ đọc sau khi khôi phục. Lưu giữ các snapshot và báo cáo kiểm toán, bao gồm mọi dải chưa được giải quyết hoặc giới hạn về độ chính xác.

Các tệp thô có thể cung cấp thêm các sự kiện không có trong các snapshot cơ sở dữ liệu. Hãy lưu giữ các tệp gốc trên host của chúng, bao gồm một dải byte cố định đối với các tệp đang hoạt động. Chỉ nhập các bản ghi có dấu thời gian tuyệt đối đáng tin cậy và định danh sự kiện rõ ràng. Kiểm tra cả nội dung có cấu trúc đầy đủ lẫn thời gian và thông điệp của sự kiện hiện có trước khi chèn: sự không khớp về siêu dữ liệu là một trường hợp chưa được giải quyết tường minh, chứ không phải sự cho phép để thêm bản sao hoặc ghi đè hàng cũ. Giữ lại các dòng không có ngày tháng và các bản ghi nhiều dòng chưa hoàn chỉnh ở dạng lưu trữ; số lượng dòng vật lý không phải là số lượng sự kiện bị mất.

Sự xung đột về thời gian/thông điệp chỉ có thể được giải quyết khi có thêm bằng chứng định danh. Ví dụ, hai bản ghi vòng đời liền kề nhau có thể ghi các giá trị `workerId` khác nhau trong cùng một mili-giây. Hãy so sánh các dòng gốc, mã băm của chúng và tất cả các trường đã lưu trước khi coi chúng là hai sự kiện riêng biệt. Chỉ riêng một giá trị siêu dữ liệu khác biệt không đủ để khẳng định liệu sự kiện đó bị thiếu hay cùng một sự kiện đã bị biến đổi.

Ghi lại một đợt khôi phục đã được rà soát dưới dạng một `HistoryManifest` mới với `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (từ `historyGapDigest`), `evidenceDigest` và một `explanation` ngắn gọn. Tham chiếu này phải khớp với một nguồn đã được xác minh trên cùng node và danh mục, với số lượng khoảng trống dương đã biết bằng với số lượng kỳ vọng của nguồn mới. Manifest gốc và các bằng chứng trang vẫn giữ nguyên không đổi. Số lượng không xác định, dấu vân tay bị thay đổi, các đợt khôi phục cạnh tranh nhau và các bản ghi đã hết hạn không thể khép lại một khoảng trống. Chỉ giao dịch cuối cùng với đầy đủ mọi hàng kỳ vọng và chuỗi băm chính xác mới xuất ra bằng chứng khôi phục riêng biệt. Đây là các thao tác bảo trì có rà soát, không phải một RPC mới chấp nhận các cờ giải quyết tùy ý.

`sync_history_sources` lưu trữ các manifest bất biến và tiến trình; `sync_history_pages` lưu trữ các mã băm trang theo thứ tự và kết quả commit. Lịch sử di trú có checksum riêng của chúng sử dụng trình chạy Omnitron/Titan/Kysera. Các trang tạo thành một chuỗi băm có bản tóm tắt cuối cùng (final digest) và tổng số hàng phải khớp với manifest nguồn. Một phản hồi bị mất có thể phát lại cùng một trang; dữ liệu bị thay đổi, chuỗi bị đứt gãy hoặc định danh xung đột sẽ làm giao dịch thất bại. Một đợt nhập một phần vẫn được đánh dấu tường minh là một phần. Quá trình thu thập dữ liệu thông thường, các gauge trực tiếp, bộ đếm nguồn và quyền sở hữu ứng dụng không bị ảnh hưởng.

Kiểm tra độ phủ bằng `omnitron node check <node>` hoặc mở rộng **Lịch sử trước biên nhận · độ phủ và khoảng trống** trong phần chẩn đoán node của Console. Cả hai đều đọc cùng một DTO `history`: mốc thời gian nguồn, số hàng đã kiểm tra/kỳ vọng, số lượng hiện có/đã khôi phục, thời gian xác minh, độ chính xác dấu thời gian được lưu giữ và các khoảng trống tường minh. Một khoảng trống đã được khôi phục sẽ hiển thị giải thích, thời gian xác minh và ID nguồn riêng biệt dưới mục `resolved`; các khoảng trống chưa được giải quyết vẫn tiếp tục hiển thị. Một dải nguồn đã được xác minh không chứng thực cho lịch sử trước đó. Số lượng hàng bị thiếu không xác định vẫn giữ nguyên là không xác định; một hàng đợi trống không thể biến nó thành số không.

Tuân thủ chính sách lưu giữ đã cấu hình trong quá trình sửa chữa. Quá trình khôi phục metric từ chối các điểm vượt quá giới hạn lịch sử của nó. Các nhật ký bị thiếu nằm ngoài giới hạn nhật ký đã chọn được tính là `expiredRows` và vẫn nằm trong các kho lưu trữ nguồn được bảo toàn; chúng không được chèn lại chỉ để rồi bị cắt tỉa lần nữa. Các bằng chứng commit mô tả một cuộc kiểm toán tại một thời điểm cụ thể, không phải sự lưu giữ vĩnh viễn của mọi payload. Các bản sao lưu cơ sở dữ liệu có thể chứng minh độc lập các UUID nhật ký hiện có và toàn bộ nội dung của chúng mà không cần tạo một bản sao thứ hai trong bảng đang hoạt động.

### Các bundle node native có thể tái tạo {#reproducible-native-node-bundles}

Chuẩn bị các bản cập nhật daemon native bên cạnh phiên bản đang chạy. Một bundle có chứa `package-lock.json` được cài đặt bằng `npm ci --omit=dev`; trình cài đặt sẽ từ chối mọi thay đổi đối với tệp khóa đó trước khi xuất bản thư mục ứng viên. Các bundle cũ hơn không có tệp khóa vẫn giữ nguyên đường dẫn cài đặt của chúng, nhưng phiên bản của các phụ thuộc bắc cầu không được đóng băng. Hãy đính kèm và xác thực tệp khóa khi chuẩn bị một đợt triển khai fleet có thể lặp lại.

Quá trình cài đặt và kích hoạt tách biệt với nhau. Quá trình cài đặt xác minh mã băm của tệp lưu trữ, cài đặt vào một thư mục ngang hàng mới, thực thi CLI của nó và ghi lại cây phụ thuộc thu được. Việc tái sử dụng phiên bản đó sẽ xác minh biên nhận cài đặt hoàn chỉnh của nó. Quá trình này không sửa chữa tại chỗ một bản phát hành đang chạy. Các phụ thuộc native phải được biên dịch và kiểm thử trên đúng hệ điều hành, kiến trúc và runtime Node của máy đích; một runtime đóng băng trên macOS không phải là một bundle cho Linux.

Một daemon vẫn đang sở hữu các tiến trình ứng dụng cần được khởi động lại có kiểm soát để thực hiện cập nhật toàn bộ node. Trước tiên, hãy thu thập chính xác danh sách kiểm kê các ứng dụng đang chạy và đã dừng, chính sách khởi động của dự án, phiên bản framework hiện tại, service unit, trạng thái riêng và hàng đợi sao chép. Mỗi ứng dụng phải khai báo xem các phụ thuộc của nó có độc lập hay không hoặc cung cấp một hợp đồng liên kết framework có thể hoàn tác. Hãy xác minh cả liên kết ứng viên lẫn việc khôi phục liên kết trước đó trên các bản sao cô lập trước khi bảo trì. Bảo toàn các bản phát hành ứng dụng, thông tin xác thực và dữ liệu trong quá trình rollback; không bao giờ khôi phục một cơ sở dữ liệu sao chép cũ đè lên các mục đã thu thập sau bản sao lưu.

Trước khi kích hoạt, Omnitron đọc các khai báo bootstrap trên đĩa của các ứng dụng từng trực tuyến trước đó bằng trình đọc cô lập của ứng viên, tệp thực thi Node đang phục vụ, các tham số preload, thư mục làm việc và môi trường riêng tư. Một lần đọc thất bại sẽ từ chối quá trình chuyển đổi trước khi bất kỳ tiến trình nào bị dừng hoặc phụ thuộc nào bị liên kết lại; CLI và Console đều nhận được cùng một lỗi nâng cấp. Môi trường đó vẫn ở lại trên node và không được ghi vào danh sách kiểm kê hay biên nhận khôi phục. Các đường dẫn bootstrap giống nhau chỉ được kiểm tra một lần, các ứng dụng ngoại tuyến không được nhập vào, và các ứng dụng cổ điển vẫn được bảo vệ bởi các hợp đồng liên kết và kiểm tra sức khỏe của chúng. Quá trình đọc có tổng thời hạn là hai phút. Bước này xác thực trình nạp đối với các liên kết ứng dụng hiện tại; nó không thay thế việc kiểm thử các liên kết ứng viên trên các bản sao cô lập.

Việc đọc khai báo không nhập mọi mô-đun worker. Trước khi chuyển đổi một runtime ứng dụng cô lập hoặc được ghim cố định, hãy xác minh toàn bộ đồ thị phụ thuộc npm vật lý của nó cũng như mã băm gói và các addon native. Một phụ thuộc được khai báo là `process`, `buffer` hoặc `events` là một gói npm mặc dù Node có mô-đun tích hợp sẵn trùng tên; một manifest thay thế bằng mô-đun tích hợp sẵn có thể vượt qua bước kiểm tra mã băm nhưng lại thất bại khi gặp lệnh import như `process/`. Hãy lưu giữ trình xác minh và snapshot phụ thuộc của mỗi bản đăng ký cùng với các artifact của nó, đồng thời từ chối các snapshot chưa hoàn chỉnh trước khi dừng các ứng dụng.

Cập nhật từng node một. Xác minh tình trạng sức khỏe, xác thực RPC và tiến trình sao chép của mọi ứng dụng từng chạy trước đó trước khi chuyển sang node tiếp theo. Chỉ riêng việc daemon đang chạy không đáp ứng được bài kiểm tra này. [Quy trình chuyển giao backend](./backend-handoff.md) chỉ khả dụng sau một quá trình chuyển đổi chủ sở hữu thường trú được chuẩn bị riêng; một bản nâng cấp bundle thông thường không âm thầm thay đổi quyền sở hữu tiến trình hay tài khoản hệ thống.

### Nâng cấp luân phiên và thay thế cơ sở dữ liệu {#rolling-upgrades-and-database-replacement}

Nâng cấp master và các node một cách độc lập. Các master mới đính kèm một biên nhận có phiên bản với `committedIds` và `discardedIds`; các node cũ sẽ bỏ qua trường bổ sung này. Các node mới vẫn chấp nhận các xác nhận cũ và ghi nhận chúng ở trạng thái chưa được xác minh. Một worker chỉ đẩy dữ liệu tới một bộ thu tùy chỉnh cần phải hỗ trợ kéo dữ liệu (pull) có xác thực trước khi nâng cấp controller của nó. Hãy kiểm tra trạng thái mesh mới và một biên nhận mới trước khi tiếp tục triển khai.

Các ID đang chờ xử lý hiện có vẫn giữ nguyên trong quá trình di trú SQLite. Các mục mới được nối thêm sẽ sử dụng một epoch buffer ngẫu nhiên bền vững và số thứ tự trên đường truyền. Do đó, một cơ sở dữ liệu cục bộ mới không thể xung đột với các ID của cơ sở dữ liệu trước đó trong sổ cái của master. Một biên nhận từ epoch khác sẽ bị từ chối. Việc khôi phục một snapshot cơ sở dữ liệu không tương đương với việc tạo một cơ sở dữ liệu mới: hãy khôi phục toàn bộ trạng thái của nó cùng nhau và điều phối việc phát lại với master. Không sao chép bảng hoặc đặt lại chuỗi (sequence) theo cách thủ công.

Bằng chứng SQLite sử dụng trình chạy di trú công khai của Omnitron, được hỗ trợ bởi Titan và Kysera. Các thay đổi lược đồ và lịch sử di trú được commit cùng nhau. Quá trình di trú mang tính bổ sung và không có rollback tự động mang tính phá hủy. Các master cũ hơn có thể xác nhận các lô từ node mới, nhưng biên nhận của chúng vẫn ở trạng thái chưa được xác minh. Sau khi một node bắt đầu phát ra các ID có gắn epoch, việc hạ cấp tệp nhị phân của nó đòi hỏi một kế hoạch tương thích tường minh: một trình tạo cũ hơn sẽ quay lại sử dụng ID dạng số và có thể gửi lại một mục đang chờ xử lý dưới một khóa sổ cái khác. Các bước kiểm tra tương thích backend bao gồm cả sổ đăng ký di trú của master và node cục bộ. Bản di trú master `014_replication_receipts` đánh dấu các kết quả lịch sử là chưa được xác minh vì không thể suy luận đáng tin cậy các bản ghi đã bị loại bỏ trước đó. Sổ cái chống trùng lặp có một khoảng thời gian lưu giữ nhất định; nó không phải là một kho lưu trữ exactly-once vô hạn.

## Triển khai cập nhật hệ thống Linux {#linux-system-delivery}

Một máy chủ Linux đã đăng ký có thể nhận operator đạt chuẩn và kế hoạch máy chủ (host plan) trong khi các dịch vụ hiện tại vẫn tiếp tục chạy. Hãy xem việc phân phối và kích hoạt là hai bước phê duyệt riêng biệt. Sử dụng tài khoản quản trị viên và lưu giữ nguyên vẹn các ID hộp thư đến (inbox ID), bản tóm tắt manifest (manifest digest) và kết quả rà soát (review) cho từng máy chủ.

| Giai đoạn | Lệnh | Bằng chứng cần lưu giữ |
| --- | --- | --- |
| Xác định máy chủ | `omnitron fleet rollout delivery-recipient <node>` | Đăng ký quản trị đã ghim. Lệnh này đọc bản ghi trên bộ điều khiển mà không liên hệ tới nút. |
| Tiếp nhận gói lưu trữ receiver | `omnitron fleet rollout import-receiver-catalog <directory>` | Bản rà soát danh mục cục bộ của gói lưu trữ gốc và bằng chứng kiểm định độc lập. |
| Gắn kết receiver | `omnitron fleet rollout import-receiver <binding>` | ID hộp thư đến cục bộ và manifest cho bên nhận đã chọn. |
| Cài đặt receiver | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` trả về một digest. `install` và `inspect` yêu cầu digest đó cùng với manifest gốc. Việc cài đặt giữ nguyên lựa chọn runtime hiện tại. |
| Nhập operator hoặc kế hoạch | `omnitron fleet rollout delivery-import <binding>` | Một hộp thư đến cục bộ và manifest riêng biệt cho mỗi lần phân phối. |
| Phân phối các đầu vào | `omnitron fleet rollout delivery <operation> <inboxId>` | Giữ lại digest của bên nhận từ `review`. Sử dụng nó cho `operator` hoặc `plan`, cũng như cho `inbox-status` hoặc `inspect` sau này. |
| Rà soát chuyển đổi | `omnitron fleet rollout system-transition prepare <inboxId>` | Sử dụng hộp thư đến **kế hoạch**, manifest của nó, bản rà soát bên nhận và bản sửa đổi lựa chọn gốc (native selection revision). Kiểm tra các stack trả về cùng số lượng ứng dụng và container trước khi phê duyệt. |

Đây là tên các lệnh. Hãy dùng `--help` của CLI đã ghim để xem các đầu vào bắt buộc. Chỉ thao tác `apply` của quá trình chuyển đổi mới có thể yêu cầu thực hiện chuyển đổi đã rà soát. Cả `apply` và `recover` đều yêu cầu digest chuẩn bị ban đầu trong `--review`, bên cạnh digest của bên nhận trong `--recipient-review`.

**Nếu bị mất phản hồi**, hãy giữ nguyên hộp thư đến đó. Đối với cài đặt receiver, sử dụng `receiver inspect`. Đối với phân phối thụ động, hãy đối chiếu `delivery inbox-status` với `delivery inspect`. Đối với quá trình chuyển đổi, hãy kiểm tra biên nhận của phiên bản gốc và operator trước khi cân nhắc khôi phục. Việc gửi thêm một yêu cầu apply khác có thể làm gián đoạn quá trình chuyển đổi đang diễn ra.

### Nơi máy chủ tiếp quản {#linux-host-operations}

Trên bên nhận, `omnitron service system-delivery` kiểm tra endpoint đã đăng ký, tài khoản và phiên bản vật lý trước khi nhận tệp. `omnitron service system-transition` giám sát quá trình chuyển đổi cặp systemd đã được rà soát. Cơ chế đối soát phía máy chủ có thể kiểm tra một thao tác bị gián đoạn. Việc khởi động chuyển tiếp (forward boot) sau khi thay thế từ bên ngoài yêu cầu một digest `review-forward` riêng biệt. `omnitron service system-transition-worker` là một worker ẩn được khởi chạy bởi cơ chế chuyển đổi. Không gọi thủ công lệnh này.

Xem [hướng dẫn nâng cấp máy chủ 0.4.40](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md) để biết các đầu vào kiểm định, điều kiện tiếp nhận và quy trình khôi phục.

## Mô hình đa vùng {#multi-region-patterns}

Sử dụng một cluster ID và cơ sở dữ liệu thẩm quyền (authority database) riêng biệt cho mỗi vùng độc lập. Một control plane duy nhất xuyên vùng đòi hỏi mọi thành viên tham gia phải kết nối được tới cùng một nút chính có quyền ghi (writable primary) trong giới hạn thời gian thuê (lease budget). Các nút được quản trị độc lập có thể sử dụng danh mục fleet và sao chép dữ liệu (replication) mà không cần tham gia vào một cluster.

## Mất kết nối và chuyển đổi dự phòng cơ sở dữ liệu {#connectivity-loss-and-database-failover}

Một bộ điều khiển bị phân vùng mạng sẽ mất quyền hạn khả dụng khi việc gia hạn thất bại hoặc thời hạn cục bộ kết thúc. Một worker không thể đọc từ nút chính có thẩm quyền sẽ từ chối hiệu lực dừng mới. Một nút dự phòng chỉ đọc (readable standby) không thể cấp phép dừng. Sau khi khôi phục cơ sở dữ liệu, hãy đối chiếu lịch sử lease đã khôi phục với các epoch đã được bên nhận chấp nhận. Một epoch cũ hơn hoặc một phiên bản thực thi (incarnation) xung đột tại cùng một epoch đòi hỏi phải đối soát. Hãy giữ nguyên các chủ sở hữu ứng dụng hiện tại và kiểm tra biên nhận của nút trước khi thử lại một thao tác còn dang dở.

## Vận hành {#operations}

| Mục tiêu | Lệnh |
| ---- | ------- |
| Kiểm tra trạng thái cluster | `omnitron cluster status` |
| Từ bỏ vai trò leader hiện tại (quản trị viên) | `omnitron cluster step-down` |
| Đăng ký một nút | `omnitron node add --name N --host H ...` |
| Kiểm tra tất cả các nút | `omnitron node check` |
| Rút tải (drain) một nút | `omnitron --json` sau đó gọi `OmnitronFleet.drainNode` (chưa có lệnh CLI rút gọn) |
| Kết nối từng nút | `omnitron node check <id>` |
| Trạng thái fleet | `omnitron fleet status` |
| Tình trạng hoạt động fleet | `omnitron fleet health` |
| Chỉ số fleet | `omnitron fleet metrics` |

## Các mô hình cần tránh {#anti-patterns}

- **Coi một leader từng quan sát được là thẩm quyền cho một hiệu lực về sau.** Cần yêu cầu epoch hiện hành tại giao dịch cơ sở dữ liệu hoặc tại bên nhận từ xa.
- **Dùng cơ sở dữ liệu độc lập cho các bộ điều khiển trong cùng một không gian tên điều phối.** Mọi ứng viên phải sử dụng một cơ sở dữ liệu thẩm quyền có quyền ghi duy nhất mà quá trình khôi phục của nó bảo toàn được các epoch.
- **Trộn lẫn cơ chế bỏ phiếu ngang hàng (peer voting) cũ với PostgreSQL leases.** Hãy chuyển đổi toàn bộ các thành viên đang bật thông qua một kế hoạch đã rà soát trước khi tiếp nhận công việc điều phối.
- **Xóa các hàng lease đã hết hạn.** Điều này làm đặt lại các fencing epoch; hãy giải phóng quyền sở hữu mà không xóa lịch sử của nó.
- **Chờ pool/lock không giới hạn.** Hãy cấu hình thời hạn cấp phát pool hữu hạn; các thao tác lease đã giới hạn sẵn câu lệnh SQL và thời gian chờ lock.
- **Coi `OmnitronSync` như một RPC độ trễ thấp.** Đây là cơ chế sao chép theo lô với chu kỳ kéo từ master danh nghĩa là 15 giây. Đối với điều phối liên daemon theo thời gian thực, hãy dùng RPC trực tiếp tới dịch vụ liên quan.
- **Chỉnh sửa `state.json` của slave và kỳ vọng nó sẽ lan truyền.** Các slave nằm ở phía hạ nguồn của cấu hình master. Mọi chỉnh sửa sẽ bị ghi đè trong lần đồng bộ tiếp theo.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md#cluster-subsystem) — vị trí của cluster trong hệ thống
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Tài liệu tham khảo dịch vụ](./services-reference.md) — `OmnitronFleet`, `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — các trường cấu hình cluster
