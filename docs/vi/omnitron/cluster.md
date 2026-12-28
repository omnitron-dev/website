---
sidebar_position: 9
id: "vi/omnitron/cluster"
slug: "/vi/docs/omnitron/cluster"
title: "Cụm (Cluster) và Fleet"
description: "Omnitron đa node — bầu chọn leader, nhân bản trạng thái, vận hành fleet."
locale: "vi"
canonicalId: "omnitron/cluster"
canonicalSha256: "77271699e9f22892"
---

# Cụm (Cluster) và Fleet {#cluster-fleet}

Khi bạn chạy Omnitron trên nhiều hơn một node, có hai hệ thống con
phối hợp chúng: **cluster** (bầu chọn leader, tính nhất quán của
control plane) và **fleet** (danh mục node, truy vấn liên node).

Trang này trình bày cả hai hệ thống đó. Người vận hành hệ thống một node có thể bỏ qua — không
thành phần nào trong số này chạy nếu không bật `cluster.enabled: true` hoặc chưa đăng ký
các node fleet.

Đã được kiểm chứng đối chiếu với `apps/omnitron/src/cluster/` và
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Để xem phần giới thiệu trực quan về owner, guardian, cấu trúc liên kết node và thuật ngữ
trên Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Hai vai trò, hai lớp {#two-roles-two-layers}

| Lớp | Khái niệm | ID dịch vụ |
| ----- | ------- | ---------- |
| Cluster | Leader / follower trong một nhóm nhỏ các daemon | `OmnitronCluster` |
| Fleet | Danh mục node, các thao tác fleet liên node | `OmnitronFleet`, `OmnitronNodes` |
| Đồng bộ trạng thái | Nhân bản theo lô giữa các daemon | `OmnitronSync` |

Một daemon ở chế độ `role: master` đóng vai trò control plane. Một daemon ở chế độ
`role: slave` chạy tự trị và đồng bộ ngược về master thông qua
`OmnitronSync`. Cơ chế điều phối cluster tùy chọn sẽ quan sát bên đang nắm giữ lease cơ sở dữ liệu hiện tại thông qua
`OmnitronCluster`; nó không tự động chuyển quyền sở hữu ứng dụng.

## Khi nào dùng thành phần nào {#when-to-use-what}

| Mô hình triển khai | Sử dụng |
| ----- | --- |
| Một máy đơn, không cần HA | Không dùng cả hai — mặc định `role: master`, không có cluster |
| Nhiều máy, không có khái niệm leader (mỗi daemon độc lập) | Fleet — đăng ký các node, truy vấn trên toàn bộ các node |
| Nhiều controller cần quan sát quyền điều hành dùng chung | Điều phối lease PostgreSQL tùy chọn; các tác động bên ngoài vẫn yêu cầu cơ chế rào chắn (fencing) ở bên nhận |
| Đa vùng (multi-region) với các edge tự trị đồng bộ về một master trung tâm | Mô hình Fleet + vai trò master-slave (không cần cluster) |

## Điều phối lấy PostgreSQL làm nguồn thẩm quyền {#postgresql-authoritative-coordination}

`LeaderElection` hiện sử dụng provider tùy chọn
`@omnitron-dev/titan-database/coordination`. Một hàng trong
`titan_database_leases` ghi lại danh tính của controller, một phiên bản thực thi mới (incarnation)
cho mỗi vòng đời tiến trình, một epoch thập phân bền vững và thời điểm hết hạn được đo bởi PostgreSQL.
Migration `016_cluster_lease` tạo bảng này thông qua lớp facade migration của Omnitron.
Provider không tự tạo bảng trong quá trình khởi động.

Cơ chế này thay thế cách triển khai bầu chọn ngang hàng (peer-election) trước đây. `requestVote` và
`leaderHeartbeat` không còn là các phương thức RPC nữa. Một bên gọi từ xa không thể tự tuyên bố mình
là leader, thay đổi term hay ngăn cản cuộc bầu chọn. Tất cả các phương thức RPC cluster còn lại
đều yêu cầu quyền hạn đã được xác thực.

Việc giành quyền và gia hạn được commit đồng bộ. Các bên tranh quyền tuần tự hóa thông qua
cùng một hàng trong cơ sở dữ liệu; việc giải phóng lease vẫn giữ nguyên giá trị epoch thay vì xóa nó đi.
Chủ sở hữu mới sẽ nhận được một epoch cao hơn. Một quyền cấp đã hết hạn không thể được gia hạn, và chủ sở hữu
cũ không thể giải phóng lease của bên kế nhiệm. Chuỗi thập phân giúp bảo toàn các giá trị epoch vượt quá
phạm vi số nguyên an toàn của JavaScript.

PostgreSQL cung cấp [thao tác chèn nhận biết xung đột](https://www.postgresql.org/docs/current/sql-insert.html),
[khóa hàng](https://www.postgresql.org/docs/current/explicit-locking.html) và
[đồng hồ cơ sở dữ liệu](https://www.postgresql.org/docs/current/functions-datetime.html).
Tất cả các bên tranh quyền phải sử dụng cùng một cơ sở dữ liệu có quyền ghi. Chính sách khôi phục/chuyển đổi dự phòng (recovery/failover) của cơ sở dữ liệu đó
phải bảo toàn các epoch đã commit. Đây là cơ chế điều phối dựa trên cơ sở dữ liệu, không phải một
quorum Raft độc lập hay nhật ký lệnh Omnitron được nhân bản.

### Thẩm quyền và rào chắn tác động (effect fencing) {#authority-and-effect-fencing}

Một worker chỉ tiếp nhận yêu cầu dừng stack được quản lý sau khi xác minh chữ ký Ed25519
của controller và đọc lease hiện tại trên node chính (primary) PostgreSQL có quyền ghi. Kế hoạch
đã ký ràng buộc cluster và node đã đăng ký tham gia, dự án nguồn và stack, phiên bản owner,
các thế hệ ứng dụng, ID container bất biến và thời hạn hiệu lực. Worker
ghi nhớ epoch cao nhất từng chấp nhận trong trạng thái bền vững của mình. Nó kiểm tra lại
thẩm quyền giữa các bước tắt ứng dụng, thu hồi hạ tầng và xóa container.
Việc mất lease có thể để lại trạng thái dừng dang dở. Hãy kiểm tra kết quả trên từng node và lấy
kế hoạch mới từ leader hiện tại trước khi tiếp tục. Công việc đã được tiếp nhận trước khi chuyển quyền có thể
hoàn tất. Một node không thể kết nối sẽ giữ nguyên trạng thái chưa xác nhận.

Sử dụng `PostgresLeaseStore.withLease` cho các tác động nằm trong cùng một giao dịch PostgreSQL.
Giao thức bên nhận hỗ trợ `stack.stop` và `stack.resume-installed`.
Quá trình khôi phục ràng buộc lần dừng node gần nhất, các thế hệ ứng dụng, bản phát hành được giữ lại, cấu hình
khởi chạy và vị trí bố trí (placement) vào một thao tác đã ký mới. Mỗi node kiểm tra lease đang hoạt động
trước khi mở owner của mình và trước khi điều phối từng lượt khởi chạy. Một lượt khởi chạy đã được
tiếp nhận có thể hoàn tất xuyên qua quá trình chuyển giao quyền leader. Các lượt khởi chạy sau đó yêu cầu thẩm quyền
hiện hành. Một kế hoạch khôi phục có cửa sổ tiếp nhận trong năm phút. Các lượt triển khai mới và việc cấp phát hạ tầng cần các adapter bên nhận
riêng biệt. Xem [Khôi phục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications). Chuyển đổi dự phòng có trạng thái (stateful failover) còn
đòi hỏi thêm một cơ chế rào chắn do dịch vụ dữ liệu thực thi. Xem [các cổng kiểm duyệt phát hành](./release-readiness.md).

Controller giới hạn độ tươi mới cục bộ tính từ **trước** thời điểm gửi yêu cầu tới cơ sở dữ liệu, sử dụng
thời gian đơn điệu (monotonic time) và một lớp bảo vệ hết hạn theo đồng hồ hệ thống (wall-clock) để đề phòng trường hợp máy chủ bị tạm ngưng (suspend). Một phản hồi đến trễ
không thể bắt đầu một vòng đời đầy đủ mới. Lỗi cơ sở dữ liệu, mất gia hạn hoặc xác nhận
hết hạn đều khiến controller trở thành follower. Các yêu cầu đang chờ xử lý không thể khôi phục vai trò cho nó
sau khi tắt máy hoặc sau khi người vận hành yêu cầu nhường quyền (step-down).

### Đăng ký tham gia cho controller hoặc worker {#enroll-a-controller-or-worker}

Áp dụng migration `016_cluster_lease` của Omnitron vào cơ sở dữ liệu thẩm quyền dùng chung.
Cấu hình môi trường dịch vụ daemon với `OMNITRON_CLUSTER_DATABASE_URL`.
Cấp cho các controller quyền `SELECT`, `INSERT` và `UPDATE` trên `titan_database_leases`.
Các worker chỉ cần quyền `SELECT`. Các kết nối từ xa yêu cầu `sslmode=verify-full`.
Sử dụng chính sách chuyển đổi dự phòng cơ sở dữ liệu có khả năng bảo toàn các lượt ghi lease đã được xác nhận.

Thiết lập các trường sau trong tệp `$OMNITRON_HOME/config.json` riêng tư của instance.
Sử dụng cùng một cluster ID cho tất cả các thành viên tham gia và một recipient ID duy nhất, ổn định cho mỗi
bản cài đặt. Ghim `nodeId` tương ứng của từng đích triển khai trong cấu trúc liên kết stack của nó. Địa chỉ của một node
có thể thay đổi độc lập với danh tính đã tiếp nhận lượt phân bổ.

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

Hai trường thời gian là tùy chọn. Mỗi lease phải bao phủ ít nhất ba khoảng heartbeat.
Các controller cũng cần một danh tính fleet cục bộ để phục vụ bầu chọn. Trạng thái đăng ký
bền vững của worker sẽ từ chối nếu thiếu cấu hình hoặc phát hiện danh tính khác khi khởi động lại.
Các fleet một controller thông thường có thể sử dụng chế độ tắt mặc định.

## Dịch vụ RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Phương thức | Quyền xác thực | Tác dụng |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin hoặc dịch vụ control-plane | Cơ chế điều phối, lý do thẩm quyền, epoch, leader quan sát được và độ tươi mới của lease |
| `stepDown()` | administrator | Tự hạ cấp cục bộ, giải phóng epoch này và đợi một khoảng thời gian lease trước khi tranh quyền lại |
| `isLeader()` | viewer/operator/admin hoặc dịch vụ control-plane | Cho biết controller này hiện có quyền cấp mới được xác nhận hay không |

```bash
omnitron cluster status
omnitron cluster step-down
```

Trạng thái bao gồm `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` và
các thao tác bên nhận được backend này hỗ trợ trong `fencedOperations`.
Hãy dùng `omnitron --json cluster status` trong tự động hóa. `participant` phân biệt giữa
controller, worker đã đăng ký tham gia và daemon độc lập. Các worker báo cáo danh tính
đã đăng ký của chúng. Một peer phiên bản cũ không có dịch vụ chẩn đoán sẽ trả về trạng thái tham gia không xác định
và mã thoát CLI khác 0. Bước kiểm tra điều kiện tiên quyết khi khôi phục sẽ kiểm tra riêng năng lực
của owner tiến trình và các bằng chứng được giữ lại.
`term` là một chuỗi epoch thập phân, hoặc `null` khi chưa quan sát thấy thẩm quyền nào.
Một quan sát đã hết hạn sẽ không có `leaderId`. Trường `votedFor` trước đây đã bị loại bỏ.
CLI báo cáo cùng thẩm quyền và lý do được trả về cho phần chẩn đoán node trên Console.

Nếu không thể xác nhận việc giải phóng lease, thao tác step-down sẽ báo lỗi; controller
cục bộ vẫn ở trạng thái bị hạ cấp và lease trong cơ sở dữ liệu sẽ hết hạn như bình thường. Nó không bao giờ
khẳng định rằng một controller khác đã tiếp quản. Việc tắt tiến trình cũng làm mất hiệu lực
các kết quả giành quyền/gia hạn đang chờ xử lý trước khi giải phóng thẩm quyền.

### Ranh giới nâng cấp {#upgrade-boundary}

Hãy chuẩn bị phần mở rộng lược đồ (schema) bổ sung và giữ lại một bản tạo phẩm hoàn nguyên (rollback artifact) đã được xác minh
trước khi thay thế backend. Các tiến trình master/slave hiện có không cần bật điều phối
cluster. Không trộn lẫn các controller bầu chọn ngang hàng kiểu cũ và các controller dùng lease
trong một control plane đang bật: hãy tắt cơ chế bầu chọn cũ trên tất cả các
thành viên tham gia trước khi đưa chế độ điều phối mới vào hoạt động. Riêng thay đổi này
không tự chuyển các workload đang chạy và cũng không chứng minh được việc chuyển đổi dự phòng có trạng thái là an toàn.

## Đồng bộ cấu hình — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon sẽ tạo một trình theo dõi mã băm cấu hình khi quá trình khởi động cluster thành công trên một controller.
Trình theo dõi này cung cấp các hàm hỗ trợ so sánh và đồng bộ hóa. Việc phân phối tự động
các tệp ecosystem giữa các controller chưa được nối vào quá trình khởi động daemon. Hãy cấp phát độc lập
các khai báo đã được kiểm duyệt lên từng controller.

## Dịch vụ RPC `OmnitronFleet` — danh mục node {#omnitronfleet-rpc-service--node-inventory}

Khác biệt với cluster. Fleet là tập hợp bất kỳ gồm các node đã đăng ký;
chúng không cần bầu chọn leader.

| Phương thức | Quyền xác thực | Tác dụng |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Tất cả các node fleet đã đăng ký |
| `getNode({nodeId})` | viewer | Một node theo ID |
| `getSummary()` | viewer | Tình trạng tổng hợp, số lượng |
| `registerNode(registration)` | operator | Thêm một node vào fleet |
| `removeNode({nodeId})` | operator | Gỡ bỏ |
| `setRole({nodeId, role})` | operator | Thăng cấp / hạ cấp |
| `drainNode({nodeId})` | operator | Rút các workload khỏi node này |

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

### Trạng thái sống của fleet {#fleet-liveness}

Bộ lập lịch master tự cập nhật hàng đã đăng ký của chính nó theo chu kỳ kiểm tra sức khỏe (health-check) đã cấu hình. Thông tin sức khỏe và kết nối từ xa đến từ các lượt kiểm tra đối với những node đã đăng ký và các quan sát mạng lưới (mesh) đã được xác thực. Một bên gọi không thể cập nhật trạng thái sống của một node bất kỳ chỉ bằng cách truyền vào ID của node đó.

Ngưỡng phát hiện ngoại tuyến (offline) của fleet được điều khiển bởi
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(mặc định `90_000 ms`).

## `OmnitronNodes` — quản lý node mở rộng {#omnitronnodes--extended-node-management}

Dịch vụ fleet nắm giữ danh sách đăng ký trực tiếp; `OmnitronNodes` nắm giữ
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

### Thanh thời gian hoạt động (Uptime bars) {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` trả về
lịch sử sức khỏe được gom nhóm theo từng phân đoạn thời gian. Ứng dụng web dùng
dữ liệu này cho các thanh mức độ sẵn sàng màu xanh lục/vàng/đỏ.

| Tham số | Mặc định (phương thức RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 phút mỗi nhóm) |

Mỗi nhóm báo cáo thời gian hoạt động của ping / omnitron dưới dạng tỷ lệ `0.0–1.0`.
(Worker theo dõi sức khỏe của daemon lưu giữ cửa sổ thời gian dài hơn — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — nhưng các tham số đó quản lý việc lưu trữ kết quả kiểm tra, chứ không phải
cửa sổ thời gian mặc định của phương thức này.)

## Đồng bộ trạng thái — dịch vụ `OmnitronSync` {#state-sync--omnitronsync-service}

Cơ chế sao chép master-slave. Các slave thu thập cục bộ metrics, logs, traces và các sự kiện cảnh báo. Master kéo các lô dữ liệu qua kết nối Netron đã xác thực mỗi 15 giây, nạp (ingest) chúng, rồi xác nhận các ID đã chấp nhận, trùng lặp hoặc bị loại bỏ tường minh. Các mục thất bại vẫn ở trạng thái chờ (pending).

| Phương thức | Tác dụng |
| ------ | ------ |
| `drainBuffer({limit?})` | Phía slave: kéo dữ liệu đang chờ mà không cần đợi chu kỳ đồng bộ định kỳ |
| `ackDrained({ids, receipt?})` | Giải phóng các ID một cách nguyên tử (atomically) và ghi nhận kết quả đã commit, bị loại bỏ hoặc chưa được xác minh |
| `getSyncStatus()` | Số byte/độ tuổi hàng đợi đo được, lịch sử biên nhận bền vững, tiến trình liên tục và các tổn thất đã ghi nhận |

Đối với lịch sử còn lưu giữ, hãy sử dụng `readUnverifiedMetrics` và `acknowledgeReconciliation` thông qua [đối soát trên controller](#reconcile-historical-metric-receipts). Các phương thức chỉ dành cho máy `issueAlertDrill` và `inspectAlertDrill` cung cấp phía worker cho [diễn tập gửi cảnh báo](./observability.md#alert-drill).

### Thông tin xác thực kết nối {#connection-credentials}

Đối với các node đã đăng ký, controller luôn mở một Xec SSH tunnel tới daemon và chỉ trình bearer token của mình cho trình lắng nghe loopback dạng số. Một cổng TCP công khai có thể truy cập được chỉ cho phép thực hiện kiểm tra độ sống (liveness probe). Bộ quay số mesh tích hợp sẽ cấp phát thông tin xác thực `service_role` có thời hạn năm phút cho mỗi node. Nó gia hạn thông tin xác thực đó trên cùng peer Netron trước khi hết hạn 30 giây, đồng thời gộp các lời gọi đồng thời và các lượt đọc heartbeat. SSH tunnel và các tác vụ đang chạy vẫn được giữ nguyên. Node tự kiểm tra độc lập danh tính đã ký và thời hạn của nó trên mỗi lần gọi.

Việc gia hạn thông tin xác thực có thời hạn tối đa mười giây. Nếu thất bại, hệ thống sẽ ngăn việc điều phối tác vụ đang chờ và kết nối lại bằng thông tin xác thực mới; nó không phát lại (replay) một thao tác thay đổi trạng thái (mutation) của ứng dụng. Chữ ký bị từ chối sẽ xóa bí mật ký của node đang lưu trong cache, trong khi lỗi quá thời gian truyền tải (transport timeout) không kết luận rằng bí mật đó bị sai. Trạng thái mesh phơi bày `credentialExpiresAt`, `credentialRefreshedAt` và `lastCredentialError`, không kèm dữ liệu thông tin xác thực. CLI và Console phân biệt rõ danh tính đã hết hạn với một kết nối đã xác thực khỏe mạnh.

Hãy cập nhật master trước các node khi áp dụng thời hạn token theo từng lời gọi: các master cũ hơn không thể gia hạn danh tính của một peer đã được chấp nhận. Một bộ quay số tùy chỉnh có thể cung cấp `refreshCredential` và `expiresAt`; các thông tin xác thực không thể gia hạn yêu cầu một kết nối mới sau khi hết hạn. Một kết nối thuần chưa xác thực có thể kiểm tra độ sống nhưng không thể thực hiện sao chép.

Xác thực mesh yêu cầu daemon từ xa xác nhận một chủ thể (principal) `service_role` với thời hạn hữu hạn. Một lượt ping chứng minh khả năng kết nối tới được. Việc đọc phiên bản phát hành để xét duyệt tiếp nhận (admission), thăm dò outbox và gửi lệnh đều yêu cầu peer đã được xác thực. Nhiều ID node đã đăng ký cùng trỏ tới một địa chỉ daemon sẽ khiến địa chỉ đó không khả dụng để điều khiển cho đến khi việc đăng ký không còn nhập nhằng.

Các lượt triển khai stack sử dụng cùng host, cổng daemon đã đăng ký và ID node tùy chọn như mesh. Lỗi ở registry hoặc trust-store sẽ dừng quá trình triển khai trước khi điều phối SSH.

Đối với khởi tạo SSH ban đầu (SSH bootstrap), hãy so sánh dấu vân tay (fingerprint) của host quan sát được với một bản sao đáng tin cậy độc lập trước khi phê duyệt. Tự động hóa sử dụng pin đã đăng ký khớp chính xác host, cổng SSH và người dùng. Nếu không có pin, Xec yêu cầu một mục khớp sẵn có trong tệp `known_hosts` của tài khoản controller. Một máy mới cần một quyết định tin cậy tường minh trước khi có thể nhận thông tin xác thực. [Kiểm tra và phê duyệt khóa host.](./terminal.md#verify-the-host-before-connecting)

### Cấu hình đồng bộ — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

Được thiết kế cho cơ chế sao chép **nhất quán cuối cùng** (**eventually consistent**):
- Các slave đệm (buffer) các danh mục dữ liệu đã bật trong SQLite WAL cục bộ với `synchronous=FULL`. Giới hạn dung lượng byte đã cấu hình có thể đẩy bỏ (evict) các mục chưa gửi cũ nhất; các tổn thất này đều được ghi nhận.
- Việc kéo dữ liệu của master tiếp tục sau khi kết nối lại đã xác thực; các mục thất bại vẫn nằm trong bộ đệm.
- Thử lại kết nối sử dụng cơ chế lùi lũy thừa (exponential backoff); các tiến trình ứng dụng vẫn tiếp tục chạy độc lập.
- Các lô dữ liệu có tính bất biến khi lặp (idempotent) — an toàn để thử lại.
- Giải quyết xung đột: dấu thời gian (timestamp) của master thắng đối với cấu hình; dữ liệu từ slave chỉ cho phép nối thêm (append-only).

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

Nếu master ngoại tuyến, các ứng dụng trên slave vẫn tiếp tục chạy độc lập. Quá trình sao chép giữ lại dữ liệu lên tới mức ngân sách bộ đệm đã cấu hình. Khi master hoạt động trở lại, dữ liệu đang chờ sẽ được rút cạn trong các lượt quét tiếp theo; trạng thái cũng lưu giữ bằng chứng về mọi tổn thất nếu có.

### Đọc riêng biệt kết nối, tồn đọng và trạng thái gửi {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` và trang chi tiết node trên Console sử dụng cùng một cách diễn giải thông qua điểm vào (entry point) an toàn cho trình duyệt `@omnitron-dev/omnitron/sync-reading`:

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

Một kênh RPC đã kết nối chứng minh khả năng liên lạc được, không chứng minh việc sao chép. Cần có một trạng thái mới trước khi master báo cáo tiến độ. Hàng đợi trống là đã rút cạn (`drained`); một xác nhận gần đây kèm hàng đợi mới phát sinh là đang theo kịp (`keeping up`). Dữ liệu chờ đã cũ là đang đuổi kịp (`catching up`), và hàng đợi không có xác nhận gần đây là bị trễ (`behind`). Các khoảng thời gian được đo trên node nguồn để sự lệch đồng hồ giữa các host không tạo ra độ trễ ảo.

Các node mới báo cáo chính xác số byte payload UTF-8. `bufferSize` bao gồm các payload đang chờ; `retainedBufferSize` còn bao gồm cả các mục đã giải phóng đang chờ theo chính sách lưu giữ. Cả hai đều không phải là kích thước trên hệ thống tệp của SQLite, các chỉ mục hay tệp WAL của nó. Một bản ghi đơn (singleton) được duy trì bởi các trigger giao dịch kết hợp với truy xuất theo chỉ mục cung cấp trạng thái mà không cần quét toàn bộ hàng đợi ở mỗi lần thăm dò. Các schema cũ sử dụng phương án dự phòng có đo đạc.

Đối tượng tùy chọn `evidence` tồn tại qua việc thay thế daemon và chu kỳ lưu giữ thông thường:

| Trường | Ý nghĩa |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Phạm vi của lịch sử được ghi nhận; không suy ra bất kỳ đảm bảo nào cho dữ liệu trước đó |
| `producedThrough` | Số thứ tự cục bộ cao nhất được tạo trong bộ đệm này |
| `releasedThrough` | Chuỗi thứ tự liên tục không còn ở trạng thái chờ; có thể bao gồm các mục bị loại bỏ hoặc bị đẩy bỏ |
| `committedThrough` | Các biên nhận payload bền vững liên tục tính từ `firstTrackedId`; dừng lại tại một mục đang chờ, chưa xác minh hoặc bị mất |
| `committedRows` | Các mục được xác nhận bởi một lần commit cơ sở dữ liệu ban đầu hoặc đối soát gắn kết payload sau đó |
| `discardedRows` | Các mục bị từ chối vĩnh viễn được giải phóng sau khi ghi nhận sự từ chối |
| `unverifiedRows` | Các mục đã giải phóng nhưng không có bằng chứng payload bền vững |
| `evictedRows` | Các mục chưa gửi bị xóa do giới hạn bộ đệm cục bộ |
| `lastCommittedAt`, `lastLossAt` | Các dấu thời gian đã lưu bền vững cho các lần commit được xác nhận và tổn thất đã biết |
| `reconciliation` | `verifiedRows`, `restoredRows`, `lastReconciledAt` về sau và phạm vi bằng chứng (`master` hoặc `source`) |

Số đếm `unverifiedRows` bằng 0 bao phủ kỷ nguyên (epoch) được ghi nhận này tính từ `firstTrackedId`. Các hàng đệm cũ hơn có thể có `syncOutcome = NULL` vì bộ tiếp nhận của chúng có trước cơ chế hạch toán biên nhận. Sự vắng mặt đó không khẳng định việc đã lưu bền vững hay bị mất; chúng nằm ngoài ranh giới đối soát này và không được âm thầm chứng nhận.

Các trường số thứ tự này là chuỗi ký tự nhằm bảo toàn độ chính xác của số nguyên. Ranh giới nằm trước mục theo dõi đầu tiên có nghĩa là chưa có biên nhận liên tục nào được chứng minh. Các bộ đếm áp dụng cho kỷ nguyên theo dõi đã nêu. Các tổn thất vẫn hiển thị ngay cả khi hàng đợi trở nên trống; việc khởi động lại hoặc một lượt dọn dẹp theo chính sách lưu giữ không được phép xóa bỏ chúng.

Master lưu bền vững kết quả của từng biên nhận trong cùng một giao dịch với dữ liệu của nó. Phản hồi bị mất và lô dữ liệu gửi lặp lại vẫn giữ nguyên kết quả đó: một mục đã bị loại bỏ trước đó không bao giờ trở thành bản trùng lặp đã commit. Nếu việc ghi nhận loại bỏ thất bại, nguồn sẽ giữ mục đó ở trạng thái chờ. Bắt đầu từ migration `015_persistent_metrics`, các metrics được ghi thông qua adapter PostgreSQL của Titan trong cùng giao dịch đó. Do đó, các biên nhận thành công chứng minh rằng cả payload và mục sổ cái (ledger entry) của nó đều đã được commit. Dấu thời gian đo đạc gốc và node nguồn đã xác thực được bảo toàn.

Trên các slave daemon đã cập nhật, adapter SQLite của Titan ghi lịch sử biểu đồ và replication outbox trong một giao dịch duy nhất. Việc ghi outbox thất bại sẽ hoàn tác (roll back) cả hai; các lần thử lại với cùng ID mẫu sẽ không đưa thêm bản trùng lặp vào hàng đợi. Cơ chế này thay thế mốc thăm dò (polling watermark) vốn có thể bỏ sót các mẫu bị trễ. Chính sách lưu giữ biểu đồ không bao giờ xóa các mục outbox chưa được gửi.

Các `unverifiedRows` lịch sử không tự động được nâng cấp trạng thái sau khi nâng cấp hệ thống. Một đích đến trong bộ nhớ (in-memory) cũ hơn có thể đã nhận các giá trị mà không lưu bền vững các mẫu gốc của chúng. Các node cũ hơn có thể nhận các biên nhận bền vững mới ngay lập tức, nhưng cần được cập nhật backend của riêng chúng để có được outbox cục bộ nguyên tử. Giới hạn bộ đệm và các bộ đếm tổn thất đã biết vẫn tiếp tục áp dụng; xem [chẩn đoán lưu trữ bền vững metrics](./observability.md#metric-persistence-and-confirmation).

### Đối soát các biên nhận metric lịch sử {#reconcile-historical-metric-receipts}

Sử dụng `omnitron --json node reconcile <node>` để kiểm tra các mục metric đã giải phóng nhưng còn được lưu giữ. Thêm `--restore` khi có chủ đích sửa chữa phần lịch sử đã xác định. Các trang được giới hạn theo số mục và số byte, cố định epoch/ranh giới nguồn và trả về một con trỏ keyset. Hoạt động thu thập và sao chép thông thường vẫn tiếp tục chạy độc lập.

Một mẫu chỉ khớp khi tên metric, ứng dụng, node nguồn, nhãn (labels), dấu thời gian gốc và giá trị của nó đều khớp. Các biểu đồ đã lấy mẫu lại (resampled) không phải là các mẫu nguồn chính xác. Việc tái sử dụng một danh tính với nội dung khác sẽ làm giao dịch thất bại. Lịch sử bị thiếu được khôi phục bằng cùng danh tính mẫu ổn định và adapter PostgreSQL của Titan như quá trình nạp thông thường. Việc khôi phục một điểm cũ không thay thế giá trị gauge mới nhất.

Nhật ký (journal) `sync_reconciliations` của master ghi lại một bằng chứng mới ở trạng thái `present` hoặc `restored`, mã băm payload, danh tính mẫu, epoch nguồn, kết quả sổ cái ban đầu, ID biên nhận và thời gian xác minh. Các mẫu đã khôi phục, bằng chứng và bộ đếm tổng hợp được commit cùng nhau. Khẳng định `sync_ingested` ban đầu được bảo toàn: một lần sửa chữa hôm nay không chứng minh rằng bộ tiếp nhận cũ đã commit dữ liệu tại thời điểm gửi ban đầu.

Ở phía nguồn, bằng chứng phải khớp với payload bất biến còn lưu giữ và epoch tương ứng. Nhật ký của nó, việc giảm `unverifiedRows` và tăng `committedRows` được commit trong một giao dịch SQLite WAL/FULL duy nhất. Lệnh xác nhận giữ chỗ trình ghi SQLite trước khi đọc snapshot nguồn, nhờ đó hoạt động nạp trực tiếp đồng thời không thể làm mất hiệu lực việc nâng cấp từ đọc sang ghi bị trì hoãn. Giá trị `syncOutcome` và `syncedAt` ban đầu không thay đổi. Các trang lặp lại và phản hồi bị mất không thể đếm hoặc khôi phục một mục hai lần. Hãy thử lại cùng con trỏ đó sau khi thất bại; không cần đặt lại hàng đợi hay khôi phục cơ sở dữ liệu. Các danh mục khác, payload đã bị cắt tỉa (pruned), các mục bị từ chối, nội dung xung đột và epoch khác đều không thể được chứng nhận qua luồng khôi phục metric này.

Nhật ký tùy chọn này có lịch sử `sync_reconciliation_migrations` kèm checksum riêng, sử dụng trình chạy migration công khai của Omnitron thông qua Titan/Kysera. Nó thêm hai bảng và giữ nguyên registry cốt lõi. Một worker đã được rà soát, biên dịch từ cùng mã nguồn, có thể đối soát một node cũ song song với daemon đang chạy của nó mà không làm thay đổi quyền sở hữu ứng dụng hay các service unit. Hãy ghim và xác minh worker, sử dụng các phụ thuộc native sẵn có của node, và kiểm thử việc mở lại cơ sở dữ liệu của nó với runtime cũ trước tiên. CLI thông thường sử dụng RPC và không bao giờ ngầm cài đặt worker.

Thao tác khôi phục tuân thủ `monitoring.metrics.historyMaxAge`; dữ liệu đã commit nhưng bị thiếu sau thời hạn lưu giữ sẽ không bị hồi sinh một cách âm thầm. Một bằng chứng ghi nhận một lần commit trong quá khứ, không đồng nghĩa với việc lưu giữ payload vô thời hạn hay tính khả dụng của bản sao/bản sao lưu. Các nhật ký bằng chứng giữ lại mã băm và danh tính độc lập với chính sách lưu giữ biểu đồ và hàng đợi, không lưu toàn bộ payload. Khi vẫn còn bất kỳ khoảng trống lịch sử chưa giải quyết hoặc tổn thất đã ghi nhận nào, ranh giới liên tục sẽ giữ thái độ thận trọng và có thể dừng lại ở ranh giới trước đó. Nó chỉ tiến vượt qua vùng bất định đó khi tất cả các khoảng trống đã được xử lý và không còn tổn thất nào được biết đến. CLI và Console phân biệt số lượng đã xác minh/đã khôi phục với phần lịch sử chưa giải quyết; một nhật ký bằng chứng không thể đọc được vẫn là một lỗi chẩn đoán tường minh.

### Lịch sử trước biên nhận chuyển phát {#history-before-delivery-receipts}

Dữ liệu trước `firstTrackedId` không có bằng chứng chuyển phát bền vững ban đầu. Lệnh `node reconcile` thông thường cố tình chỉ hoạt động trong phạm vi ranh giới được theo dõi (tracked frontier). Một cuộc kiểm toán lịch sử lưu giữ riêng biệt có thể xác định những gì hiện đang tồn tại mà không viết lại các khẳng định ban đầu hay đẩy ranh giới đó lùi về sau.

Hãy tuân theo trình tự này khi khôi phục lịch sử cũ:

1. Bảo toàn các bản chụp (snapshot) SQLite nhất quán trên các node gốc của chúng trước khi chính sách lưu giữ hàng đợi xóa thêm bằng chứng. Kiểm kê các bản chụp cũ hơn và các bản sao lưu PostgreSQL; loại trừ các cơ sở dữ liệu xác thực và các bản ghi kiểm thử khói (smoke-test) tổng hợp.
2. Xác minh các danh tính nguồn chồng chéo dựa trên toàn bộ nội dung của chúng. Hợp nhất (union) các bản chụp lặp lại theo chuỗi bộ đệm hoặc log UUID gốc. Ghi lại mã băm tệp nguồn, giới hạn thời gian chính xác, số lượng hàng và mọi dải chuỗi bị thiếu.
3. Kiểm tra các trang giới hạn đối chiếu với đích đến. Một metric phải khớp với tên, giá trị, dấu thời gian và các nhãn đã chuẩn hóa ban đầu của nó. Một gauge được lấy mẫu lại (resampled) không phải là phép đo ban đầu. Các bản log SQLite cũ chỉ lưu giữ đến đơn vị mili giây thay vì chuỗi micro giây đã được truyền đi: hãy so sánh ở độ chính xác được lưu giữ, bao gồm tất cả các trường có cấu trúc và số lượng bản ghi bằng nhau.
4. Chỉ khôi phục các bản ghi đủ điều kiện bị thiếu. `reconcileHistoryPage` sử dụng bộ điều hợp giao dịch PostgreSQL của Titan; payload, bằng chứng trang và bộ đếm tiến trình được commit cùng nhau với các thiết lập PostgreSQL bền vững. Giữ cho giao thức truyền tải đã xác thực, runtime gốc và hạn mức bộ nhớ/trang luôn rõ ràng trong worker bảo trì đã được rà soát. Daemon không bao giờ tự động cài đặt hoặc thực thi ngầm một worker như vậy.
5. Lặp lại phép so sánh nội dung chỉ đọc sau khi khôi phục. Bảo toàn các bản chụp và báo cáo kiểm toán, bao gồm mọi dải chưa được giải quyết hoặc giới hạn về độ chính xác.

Các tệp thô có thể cung cấp thêm các sự kiện không có trong các bản chụp cơ sở dữ liệu. Hãy bảo toàn các tệp gốc trên máy chủ của chúng, bao gồm một dải byte cố định đối với các tệp đang hoạt động. Chỉ nhập (import) các bản ghi có dấu thời gian tuyệt đối đáng tin cậy và danh tính sự kiện không mơ hồ. Kiểm tra cả toàn bộ nội dung có cấu trúc lẫn thời gian và thông điệp của sự kiện hiện có trước khi chèn: sự không khớp về metadata là một trường hợp chưa giải quyết tường minh, chứ không phải là sự cho phép để thêm bản sao hoặc ghi đè lên hàng cũ. Giữ lưu trữ các dòng không có ngày tháng và các bản ghi nhiều dòng chưa hoàn chỉnh; số lượng dòng vật lý không phải là số lượng sự kiện bị mất.

Sự xung đột về thời gian/thông điệp chỉ có thể được giải quyết khi có thêm bằng chứng danh tính. Ví dụ, hai bản ghi vòng đời liền kề nhau có thể chỉ định các giá trị `workerId` khác nhau tại cùng một mili giây. Hãy so sánh các dòng gốc, mã băm của chúng và tất cả các trường đã lưu trữ trước khi coi chúng là hai sự kiện riêng biệt. Chỉ riêng một giá trị metadata khác nhau không đủ để khẳng định liệu sự kiện đó bị thiếu hay cùng một sự kiện đã bị biến đổi.

Ghi lại một đợt khôi phục đã được rà soát dưới dạng một `HistoryManifest` mới kèm theo `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (từ `historyGapDigest`), `evidenceDigest` và một `explanation` ngắn gọn. Tham chiếu phải khớp với một nguồn đã được xác minh từ trước trên cùng một node và danh mục, với số lượng khoảng trống dương đã biết bằng với số lượng kỳ vọng của nguồn mới. Manifest ban đầu và các bằng chứng trang vẫn giữ nguyên không đổi. Số lượng không xác định, dấu vân tay (fingerprint) bị thay đổi, các đợt khôi phục cạnh tranh nhau và các bản ghi đã hết hạn không thể khép lại một khoảng trống. Chỉ giao dịch cuối cùng với đầy đủ mọi hàng kỳ vọng và chuỗi băm chính xác mới công bố bằng chứng khôi phục riêng biệt. Đây là các tác vụ bảo trì được rà soát, không phải là một RPC mới chấp nhận các cờ giải quyết tùy ý.

`sync_history_sources` lưu trữ các manifest bất biến và tiến trình; `sync_history_pages` lưu trữ các mã băm trang theo thứ tự và kết quả commit. Lịch sử migration được kiểm tra checksum riêng biệt của chúng sử dụng trình chạy Omnitron/Titan/Kysera. Các trang tạo thành một chuỗi băm có digest cuối cùng và tổng số hàng phải khớp với manifest nguồn. Một phản hồi bị mất có thể phát lại (replay) cùng một trang đó; dữ liệu bị thay đổi, chuỗi bị đứt gãy hoặc danh tính xung đột sẽ làm giao dịch thất bại. Một lần nhập một phần vẫn được đánh dấu rõ ràng là một phần. Quá trình thu nạp dữ liệu bình thường, các gauge trực tiếp, bộ đếm nguồn và quyền sở hữu ứng dụng không bị ảnh hưởng.

Kiểm tra độ bao phủ bằng `omnitron node check <node>` hoặc mở rộng mục **Lịch sử trước biên nhận · độ bao phủ và khoảng trống** trong phần chẩn đoán node trên Console. Cả hai đều đọc cùng một `history` DTO: giới hạn thời gian nguồn, số hàng đã kiểm tra/kỳ vọng, số lượng hiện có/đã khôi phục, thời gian xác minh, độ chính xác dấu thời gian được lưu giữ và các khoảng trống tường minh. Một khoảng trống đã được khôi phục sẽ hiển thị lời giải thích, thời gian xác minh và ID nguồn riêng biệt trong mục `resolved`; các khoảng trống chưa được giải quyết vẫn tiếp tục hiển thị. Một dải nguồn đã được xác minh không chứng thực cho lịch sử trước đó. Số lượng hàng bị thiếu không xác định sẽ vẫn là không xác định; một hàng đợi trống không thể biến nó thành con số không.

Tuân thủ chính sách lưu giữ đã cấu hình trong quá trình sửa chữa. Việc khôi phục metric từ chối các điểm vượt quá tầm lưu giữ lịch sử của nó. Các log bị thiếu nằm ngoài tầm lưu giữ log đã chọn được tính là `expiredRows` và vẫn nằm trong các kho lưu trữ nguồn được bảo toàn; chúng không được chèn lại chỉ để rồi bị cắt tỉa (prune) lần nữa. Bằng chứng commit mô tả một cuộc kiểm toán tại một thời điểm cụ thể, không phải sự lưu giữ vĩnh viễn cho mọi payload. Các bản sao lưu cơ sở dữ liệu có thể chứng minh độc lập các log UUID hiện có và toàn bộ nội dung của chúng mà không cần tạo bản sao thứ hai trong bảng đang hoạt động.

### Gói node native có thể tái tạo {#reproducible-native-node-bundles}

Chuẩn bị các bản cập nhật daemon native song song bên cạnh phiên bản đang chạy. Một gói (bundle) có chứa `package-lock.json` được cài đặt bằng `npm ci --omit=dev`; trình cài đặt sẽ từ chối mọi thay đổi đối với tệp lock đó trước khi phát hành thư mục ứng viên. Các gói cũ hơn không có tệp lock vẫn giữ nguyên đường dẫn cài đặt của chúng, nhưng phiên bản các phần phụ thuộc bắc cầu (transitive dependency) của chúng không được đóng băng. Hãy đính kèm và xác thực tệp lock khi chuẩn bị một đợt triển khai đồng loạt (fleet rollout) có thể lặp lại.

Cài đặt và kích hoạt là hai bước tách biệt. Quá trình cài đặt sẽ xác minh mã băm của tệp lưu trữ, cài đặt vào một thư mục đồng cấp (sibling) mới tinh, thực thi CLI của nó và ghi lại cây phần phụ thuộc kết quả. Việc tái sử dụng phiên bản đó sẽ xác minh toàn bộ biên nhận cài đặt của nó. Quá trình này không sửa chữa tại chỗ một bản phát hành đang chạy. Các phần phụ thuộc native phải được biên dịch và kiểm thử đối với hệ điều hành, kiến trúc và Node runtime của máy đích; một runtime đóng băng trên macOS không phải là một gói dành cho Linux.

Một daemon vẫn đang sở hữu các tiến trình ứng dụng cần được khởi động lại có kiểm soát để thực hiện cập nhật toàn bộ node. Trước tiên, hãy thu thập chính xác danh sách kiểm kê ứng dụng đang chạy và đã dừng, chính sách khởi động dự án, phiên bản framework hiện tại, service unit, trạng thái riêng và hàng đợi sao chép (replication queue). Mỗi ứng dụng phải khai báo liệu các phần phụ thuộc của nó có độc lập hay không hoặc phải cung cấp một hợp đồng liên kết framework có thể đảo ngược. Xác minh cả liên kết ứng viên lẫn việc khôi phục liên kết trước đó trên các bản sao cô lập trước khi bảo trì. Bảo toàn các bản phát hành ứng dụng, thông tin xác thực và dữ liệu trong quá trình quay lui (rollback); không bao giờ khôi phục một cơ sở dữ liệu sao chép cũ đè lên các mục đã thu thập sau bản sao lưu.

Trước khi kích hoạt, Omnitron đọc các khai báo bootstrap trên đĩa của các ứng dụng trực tuyến trước đó bằng trình đọc cô lập của bản ứng viên, tệp thực thi Node đang phục vụ, các đối số preload, thư mục làm việc và môi trường riêng. Một lần đọc thất bại sẽ từ chối quá trình chuyển đổi trước khi bất kỳ tiến trình nào bị dừng hoặc phần phụ thuộc bị liên kết lại; CLI và Console đều nhận được cùng một lỗi nâng cấp. Môi trường vẫn nằm lại trên node và không được ghi vào danh sách kiểm kê hay biên nhận khôi phục. Các đường dẫn bootstrap giống hệt nhau chỉ được kiểm tra một lần, các ứng dụng ngoại tuyến không được nhập, và các ứng dụng cổ điển vẫn được bảo vệ bởi các hợp đồng liên kết và kiểm tra sức khỏe của chúng. Quá trình đọc có thời hạn tối đa tổng cộng là hai phút. Bước này xác thực trình nạp (loader) với các liên kết ứng dụng hiện tại; nó không thay thế cho việc kiểm thử các liên kết ứng viên trên các bản sao cô lập.

Việc đọc khai báo không nạp mọi mô-đun worker. Trước khi chuyển đổi một runtime ứng dụng cô lập hoặc được ghim (pinned), hãy xác minh toàn bộ đồ thị phần phụ thuộc npm vật lý của nó cũng như các mã băm gói và các addon native. Một phần phụ thuộc được khai báo là `process`, `buffer` hoặc `events` là một gói npm ngay cả khi Node có mô-đun tích hợp sẵn (builtin) trùng tên; một manifest thay thế bằng mô-đun tích hợp sẵn có thể vượt qua bước kiểm tra mã băm nhưng lại thất bại khi thực hiện câu lệnh import như `process/`. Hãy lưu giữ trình xác minh và bản chụp phần phụ thuộc của mỗi lần đăng ký cùng với các tạo phẩm (artifact) của nó, và từ chối các bản chụp chưa hoàn chỉnh trước khi dừng các ứng dụng.

Cập nhật từng node một. Xác minh trạng thái sức khỏe, xác thực RPC và tiến độ sao chép của mọi ứng dụng đã chạy trước đó trước khi chuyển sang node tiếp theo. Chỉ riêng việc daemon đang chạy không đáp ứng đủ kiểm tra này. [Quy trình bàn giao backend](./backend-handoff.md) chỉ khả dụng sau khi thực hiện một quá trình chuyển giao chủ sở hữu thường trú (resident-owner transition) được chuẩn bị riêng; một bản nâng cấp gói thông thường không âm thầm thay đổi quyền sở hữu tiến trình hay tài khoản hệ thống.

### Nâng cấp cuốn chiếu và thay thế cơ sở dữ liệu {#rolling-upgrades-and-database-replacement}

Nâng cấp master và các node một cách độc lập. Các master mới đính kèm một biên nhận có phiên bản với `committedIds` và `discardedIds`; các node cũ sẽ bỏ qua trường bổ sung này. Các node mới vẫn chấp nhận các xác nhận cũ, nhưng ghi nhận chúng là chưa được xác minh. Một worker chỉ đẩy dữ liệu đến một bộ thu tùy chỉnh cần phải hỗ trợ kéo dữ liệu có xác thực (authenticated pull) trước khi nâng cấp controller của nó. Hãy kiểm tra trạng thái mesh mới nhất và một biên nhận mới trước khi tiếp tục bước triển khai tiếp theo.

Các ID đang chờ xử lý hiện có giữ nguyên không đổi trong quá trình migration SQLite. Các mục mới được thêm vào sẽ sử dụng một buffer epoch ngẫu nhiên bền vững và số thứ tự trên đường truyền. Do đó, một cơ sở dữ liệu cục bộ mới không thể xung đột với các ID của cơ sở dữ liệu trước đó trong sổ cái của master. Một biên nhận từ một epoch khác sẽ bị từ chối. Việc khôi phục một bản chụp cơ sở dữ liệu không tương đương với việc tạo một cơ sở dữ liệu mới: hãy khôi phục toàn bộ trạng thái của nó cùng nhau và phối hợp phát lại (replay) với master. Không sao chép bảng hoặc đặt lại chuỗi thủ công.

Bằng chứng SQLite sử dụng trình chạy migration công khai của Omnitron, được hỗ trợ bởi Titan và Kysera. Các thay đổi lược đồ và lịch sử migration được commit cùng nhau. Quá trình migration mang tính bổ sung (additive) và không có cơ chế quay lui tự động mang tính phá hủy. Các master cũ hơn có thể xác nhận các lô từ node mới, nhưng biên nhận của chúng vẫn ở trạng thái chưa được xác minh. Sau khi một node bắt đầu phát ra các ID có kèm epoch, việc hạ cấp tệp nhị phân của nó đòi hỏi một kế hoạch tương thích tường minh: một producer cũ hơn sẽ quay trở lại sử dụng ID dạng số và có thể gửi lại một mục đang chờ xử lý dưới một khóa sổ cái khác. Các kiểm tra tính tương thích của backend bao quát cả sổ đăng ký migration của master lẫn của node cục bộ. Bản migration `014_replication_receipts` của master đánh dấu các kết quả lịch sử là chưa được xác minh vì các mục bị loại bỏ trước đó không thể được suy luận một cách đáng tin cậy. Sổ cái chống trùng lặp có một cửa sổ lưu giữ nhất định; nó không phải là một kho lưu trữ exactly-once không giới hạn.

## Phân phối bản cập nhật hệ thống Linux {#linux-system-delivery}

Một host Linux đã đăng ký có thể nhận operator đủ tiêu chuẩn và host plan
trong khi các service hiện tại vẫn tiếp tục chạy. Hãy coi việc phân phối và
kích hoạt là hai bước phê duyệt riêng biệt. Sử dụng tài khoản quản trị viên và
lưu giữ nguyên các inbox ID, manifest digest và bản đánh giá gốc cho từng host.

| Giai đoạn | Lệnh | Bằng chứng cần lưu giữ |
| --- | --- | --- |
| Xác định host | `omnitron fleet rollout delivery-recipient <node>` | Đăng ký quản trị đã ghim. Lệnh này đọc bản ghi trên controller mà không liên hệ tới node. |
| Tiếp nhận tệp lưu trữ receiver | `omnitron fleet rollout import-receiver-catalog <directory>` | Bản đánh giá catalog cục bộ của tệp lưu trữ gốc và bằng chứng kiểm định độc lập. |
| Gắn kết receiver | `omnitron fleet rollout import-receiver <binding>` | Inbox ID cục bộ và manifest cho bên nhận đã chọn. |
| Cài đặt receiver | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` trả về một digest. `install` và `inspect` yêu cầu digest đó cùng với manifest gốc. Việc cài đặt giữ nguyên lựa chọn runtime hiện tại. |
| Nhập operator hoặc plan | `omnitron fleet rollout delivery-import <binding>` | Một inbox cục bộ và manifest riêng biệt cho mỗi lần phân phối. |
| Phân phối các đầu vào | `omnitron fleet rollout delivery <operation> <inboxId>` | Giữ lại recipient digest từ `review`. Sử dụng nó cho `operator` hoặc `plan` và cho các lệnh `inbox-status` hoặc `inspect` sau này. |
| Đánh giá quá trình chuyển đổi | `omnitron fleet rollout system-transition prepare <inboxId>` | Sử dụng inbox **plan**, manifest của nó, bản đánh giá bên nhận và bản sửa đổi lựa chọn gốc. Kiểm tra các stack, số lượng ứng dụng và container trả về trước khi phê duyệt. |

Đây là tên các lệnh. Sử dụng `--help` của CLI đã ghim để xem các đầu vào bắt buộc.
Chỉ thao tác `apply` của quá trình chuyển đổi mới có thể yêu cầu chuyển đổi đã đánh giá.
Cả `apply` và `recover` đều yêu cầu preparation digest gốc trong `--review`,
bên cạnh recipient digest trong `--recipient-review`.

**Nếu phản hồi bị mất**, hãy giữ nguyên cùng một inbox. Đối với cài đặt receiver,
sử dụng `receiver inspect`. Đối với phân phối thụ động, so sánh `delivery inbox-status`
với `delivery inspect`. Đối với quá trình chuyển đổi, kiểm tra instance gốc và
biên nhận của operator trước khi cân nhắc khôi phục. Việc gửi thêm một yêu cầu apply khác
có thể làm gián đoạn quá trình chuyển đổi đang diễn ra.

### Điểm tiếp quản của host {#linux-host-operations}

Trên máy nhận, `omnitron service system-delivery` kiểm tra endpoint đã đăng ký,
tài khoản và instance vật lý trước khi tiếp nhận tệp.
`omnitron service system-transition` giám sát quá trình chuyển đổi cặp systemd đã
được đánh giá. Quá trình đối soát phía host có thể kiểm tra một thao tác bị gián đoạn.
Việc khởi động tiến (forward boot) sau khi thay thế từ bên ngoài yêu cầu một digest
`review-forward` riêng biệt. `omnitron service system-transition-worker` là một worker ẩn
được khởi chạy bởi cơ chế chuyển đổi. Không gọi thủ công worker này.

Xem [hướng dẫn nâng cấp host 0.4.42](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md)
để biết các đầu vào kiểm định, điều kiện tiếp nhận và quy trình khôi phục.

## Mô hình đa vùng {#multi-region-patterns}

Sử dụng một cluster ID và cơ sở dữ liệu thẩm quyền riêng biệt cho mỗi vùng độc lập.
Một control plane xuyên vùng duy nhất đòi hỏi mọi thành viên tham gia phải kết nối được
tới cùng một primary có quyền ghi trong phạm vi thời gian lease cho phép. Các node được
quản trị độc lập có thể sử dụng fleet inventory và cơ chế sao chép mà không cần tham gia vào một cluster.

## Mất kết nối và chuyển đổi dự phòng cơ sở dữ liệu {#connectivity-loss-and-database-failover}

Một controller bị phân mảnh mạng sẽ mất quyền hạn khả dụng khi gia hạn thất bại
hoặc quá thời hạn cục bộ. Một worker không thể đọc từ primary có thẩm quyền
sẽ từ chối hiệu lực dừng mới. Một bản dự phòng (standby) chỉ đọc không thể cấp phép lệnh dừng.
Sau khi khôi phục cơ sở dữ liệu, hãy so sánh lịch sử lease đã khôi phục với các epoch
được bên nhận chấp nhận. Một epoch cũ hơn hoặc một incarnation xung đột ở cùng một
epoch đòi hỏi phải đối soát. Giữ nguyên các owner ứng dụng hiện có và kiểm tra
biên nhận của node trước khi thử lại một thao tác còn dang dở.

## Vận hành {#operations}

| Mục tiêu | Lệnh |
| ---- | ------- |
| Kiểm tra trạng thái cluster | `omnitron cluster status` |
| Từ bỏ quyền leader hiện tại (quản trị viên) | `omnitron cluster step-down` |
| Đăng ký một node | `omnitron node add --name N --host H ...` |
| Kiểm tra tất cả các node | `omnitron node check` |
| Rút tải khỏi node | `omnitron --json` sau đó `OmnitronFleet.drainNode` (chưa có lệnh rút gọn trên CLI) |
| Khả năng kết nối từng node | `omnitron node check <id>` |
| Trạng thái fleet | `omnitron fleet status` |
| Tình trạng sức khỏe fleet | `omnitron fleet health` |
| Chỉ số fleet | `omnitron fleet metrics` |

## Các thực hành cần tránh {#anti-patterns}

- **Coi leader đã quan sát được là giấy phép cho một hiệu lực về sau.** Cần yêu cầu
  epoch hiện tại ngay tại transaction cơ sở dữ liệu hoặc ở máy nhận từ xa.
- **Dùng các cơ sở dữ liệu độc lập cho các controller trong cùng một namespace điều phối.**
  Tất cả các bên tranh cử phải sử dụng một cơ sở dữ liệu thẩm quyền có quyền ghi duy nhất
  mà quá trình khôi phục của nó bảo toàn được các epoch.
- **Trộn lẫn cơ chế bỏ phiếu peer cũ với PostgreSQL lease.** Chuyển đổi tất cả
  các thành viên đang bật thông qua một kế hoạch đã được đánh giá trước khi tiếp nhận công việc điều phối.
- **Xóa các hàng lease đã hết hạn.** Việc này sẽ đặt lại các fencing epoch; giải phóng quyền sở hữu
  mà không xóa lịch sử của nó.
- **Chờ pool/lock không giới hạn.** Cấu hình thời hạn lấy kết nối từ pool hữu hạn;
  các thao tác lease đã giới hạn sẵn câu lệnh SQL và thời gian chờ lock.
- **Coi `OmnitronSync` như một RPC độ trễ thấp.** Đây là cơ chế sao chép
  theo lô với chu kỳ pull từ master danh định là 15 giây. Đối với điều phối
  liên daemon theo thời gian thực, hãy sử dụng RPC trực tiếp tới
  service liên quan.
- **Chỉnh sửa `data/daemon-state.db` của slave và kỳ vọng nó được lan truyền.**
  Các slave nằm ở tuyến dưới của cấu hình master. Mọi chỉnh sửa sẽ bị ghi đè ở
  lần đồng bộ tiếp theo.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md#cluster-subsystem) — vị trí của
  cluster trong hệ thống
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Tài liệu tham khảo dịch vụ](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — các trường cấu hình cluster
