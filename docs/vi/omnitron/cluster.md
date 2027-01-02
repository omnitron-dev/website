---
sidebar_position: 9
id: "vi/omnitron/cluster"
slug: "/vi/docs/omnitron/cluster"
title: "Cluster và Fleet"
description: "Omnitron đa nút — bầu chọn leader, sao chép trạng thái, vận hành fleet."
locale: "vi"
canonicalId: "omnitron/cluster"
canonicalSha256: "0362ccdfa3733a05"
---

# Cluster và Fleet {#cluster-fleet}

Khi bạn chạy Omnitron trên nhiều hơn một nút (node), có hai hệ thống con
phối hợp chúng: **cluster** (bầu chọn leader, nhất quán control-plane)
và **fleet** (danh mục nút, truy vấn liên nút).

Trang này trình bày cả hai thành phần đó. Người vận hành đơn nút có thể bỏ qua — không có
thành phần nào trong số này chạy nếu không bật `cluster.enabled: true` hoặc đăng ký
các nút fleet.

Đã được kiểm chứng dựa trên `apps/omnitron/src/cluster/` và
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Để có phần giới thiệu trực quan về owner, guardian, cấu trúc liên kết nút và các thuật ngữ
trên Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Hai vai trò, hai lớp {#two-roles-two-layers}

| Lớp | Khái niệm | Service id |
| --- | --------- | ---------- |
| Cluster | Leader / follower giữa một tập nhỏ các daemon | `OmnitronCluster` |
| Fleet | Danh mục nút, các thao tác fleet liên nút | `OmnitronFleet`, `OmnitronNodes` |
| Đồng bộ trạng thái | Sao chép theo lô giữa daemon với daemon | `OmnitronSync` |

Một daemon ở `role: master` đóng vai trò là control plane. Một daemon ở
`role: slave` chạy độc lập và đồng bộ ngược về master qua
`OmnitronSync`. Cơ chế điều phối cluster tùy chọn theo dõi bên đang giữ lease cơ sở dữ liệu hiện tại thông qua
`OmnitronCluster`; nó không tự động chuyển giao quyền sở hữu ứng dụng.

## Khi nào dùng thành phần nào {#when-to-use-what}

| Thiết lập | Sử dụng |
| --------- | ------- |
| Một máy đơn lẻ, không cần HA | Không dùng thành phần nào — mặc định `role: master`, không có cluster |
| Nhiều máy, không có khái niệm leader (mỗi daemon độc lập) | Fleet — đăng ký các nút, truy vấn trên toàn bộ chúng |
| Nhiều controller cần quan sát quyền hạn dùng chung | Điều phối lease PostgreSQL tùy chọn; các hiệu ứng bên ngoài vẫn yêu cầu cơ chế rào chắn tại bên nhận (recipient fencing) |
| Đa vùng với các nút biên tự trị đồng bộ về một master trung tâm | Fleet + mô hình vai trò master-slave (không cần cluster) |

## Điều phối lấy PostgreSQL làm nguồn chân lý {#postgresql-authoritative-coordination}

`LeaderElection` hiện sử dụng provider tùy chọn
`@omnitron-dev/titan-database/coordination`. Một hàng trong
`titan_database_leases` ghi lại định danh controller, một incarnation mới cho
mỗi vòng đời tiến trình, một epoch thập phân bền vững và thời điểm hết hạn được đo bởi PostgreSQL.
Migration `016_cluster_lease` tạo bảng này thông qua lớp facade migration của Omnitron.
Provider không tự tạo bảng trong quá trình khởi động.

Điều này thay thế cách triển khai bầu chọn ngang hàng trước đây. `requestVote` và
`leaderHeartbeat` không còn là các phương thức RPC nữa. Bên gọi từ xa không thể tự tuyên bố mình
là leader, thay đổi term hoặc ngăn cản việc bầu chọn. Tất cả các phương thức RPC cluster còn lại
đều yêu cầu quyền hạn đã xác thực.

Việc giành quyền và gia hạn đều commit đồng bộ. Các bên cạnh tranh được tuần tự hóa thông qua
cùng một hàng cơ sở dữ liệu; việc giải phóng lease sẽ giữ nguyên epoch thay vì xóa đi.
Chủ sở hữu mới nhận một epoch cao hơn. Một quyền cấp đã hết hạn không thể được gia hạn, và chủ sở hữu cũ
không thể giải phóng lease của bên kế nhiệm. Chuỗi thập phân giúp bảo toàn các epoch vượt quá
phạm vi số nguyên an toàn của JavaScript.

PostgreSQL cung cấp [chèn nhận biết xung đột](https://www.postgresql.org/docs/current/sql-insert.html),
[khóa cấp hàng](https://www.postgresql.org/docs/current/explicit-locking.html) và
[đồng hồ cơ sở dữ liệu](https://www.postgresql.org/docs/current/functions-datetime.html).
Tất cả các bên cạnh tranh phải dùng chung một cơ sở dữ liệu có thể ghi. Chính sách khôi phục/chuyển đổi dự phòng
của nó phải bảo toàn các epoch đã commit. Đây là cơ chế điều phối dựa trên cơ sở dữ liệu, không phải một
quorum Raft độc lập hay nhật ký lệnh Omnitron được sao chép.

### Quyền hạn và rào chắn hiệu ứng (effect fencing) {#authority-and-effect-fencing}

Một worker chỉ tiếp nhận lệnh dừng stack được quản lý sau khi xác minh chữ ký Ed25519 của
controller và đọc lease hiện tại trên PostgreSQL primary có thể ghi. Kế hoạch
đã ký ràng buộc cluster và nút đã đăng ký, project và stack nguồn, owner
revision, các generation của ứng dụng, các ID container bất biến và thời điểm hết hạn. Worker
ghi nhớ epoch cao nhất đã chấp nhận vào trạng thái bền vững của mình. Nó kiểm tra lại
quyền hạn giữa các bước tắt ứng dụng, thu hồi hạ tầng và xóa container.
Việc mất lease có thể khiến quá trình dừng bị dở dang. Hãy kiểm tra kết quả trên từng nút và lấy kế hoạch
mới từ leader hiện tại trước khi tiếp tục. Công việc đã được tiếp nhận trước khi chuyển giao có thể
hoàn tất. Một nút không thể kết nối sẽ giữ trạng thái chưa được xác nhận.

Hãy dùng `PostgresLeaseStore.withLease` cho các hiệu ứng nằm trong cùng một transaction PostgreSQL.
Giao thức bên nhận hỗ trợ `stack.stop` và `stack.resume-installed`.
Quá trình khôi phục ràng buộc lần dừng nút cuối cùng, các generation của ứng dụng, bản phát hành được giữ lại, cấu hình
khởi chạy và vị trí đặt (placement) vào một thao tác đã ký mới. Mỗi nút kiểm tra lease
đang hoạt động trước khi mở owner của mình và trước khi điều phối từng lần khởi chạy. Một lần khởi chạy đã được
tiếp nhận có thể hoàn tất xuyên qua quá trình chuyển giao quyền lãnh đạo. Các lần khởi chạy sau đó yêu cầu quyền hạn
hiện hành. Một kế hoạch khôi phục có cửa sổ tiếp nhận kéo dài năm phút. Các lượt triển khai mới và việc cấp phát hạ tầng cần các recipient adapter
riêng biệt. Xem [Khôi phục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications). Chuyển đổi dự phòng có trạng thái
còn cần thêm cơ chế rào chắn do dịch vụ dữ liệu thực thi. Xem [các cổng bàn giao](./release-readiness.md).

Controller giới hạn độ tươi cục bộ tính từ **trước** yêu cầu cơ sở dữ liệu của nó, sử dụng
thời gian đơn điệu (monotonic time) và cơ chế bảo vệ hết hạn theo đồng hồ thực (wall-clock) cho trường hợp tạm ngưng máy chủ (và kiểm tra
`NodeLease.authorizeRenewal` trước khi gia hạn lease). Một phản hồi bị trễ
không thể bắt đầu một vòng đời đầy đủ mới. Lỗi cơ sở dữ liệu, mất gia hạn hoặc xác nhận
hết hạn sẽ biến controller thành follower. Các yêu cầu đang chờ không thể phục hồi lại vai trò của nó
sau khi tắt hoặc sau lệnh step-down do người vận hành yêu cầu.

### Đăng ký (enroll) một controller hoặc worker {#enroll-a-controller-or-worker}

Áp dụng migration `016_cluster_lease` của Omnitron lên cơ sở dữ liệu quyền hạn dùng chung.
Cấu hình môi trường dịch vụ daemon với `OMNITRON_CLUSTER_DATABASE_URL`.
Cấp cho các controller quyền `SELECT`, `INSERT` và `UPDATE` trên `titan_database_leases`.
Các worker chỉ cần quyền `SELECT`. Các kết nối từ xa yêu cầu `sslmode=verify-full`.
Hãy sử dụng chính sách failover cơ sở dữ liệu bảo toàn được các thao tác ghi lease đã xác nhận.

Thiết lập các trường sau trong tệp `$OMNITRON_HOME/config.json` riêng của instance.
Sử dụng cùng một cluster ID giữa các thành viên tham gia và một recipient ID duy nhất, ổn định cho mỗi
bản cài đặt. Ghim `nodeId` tương ứng của từng đích trong cấu trúc liên kết stack của nó. Địa chỉ của một nút
có thể thay đổi độc lập với định danh đã chấp nhận phân bổ.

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

Hai trường thời gian là tùy chọn. Mỗi lease phải bao phủ ít nhất ba khoảng
nhịp tim (heartbeat interval). Các controller cũng cần một định danh fleet cục bộ để tham gia bầu chọn. Việc đăng ký
bền vững của worker sẽ từ chối cấu hình bị thiếu hoặc một định danh khác khi khởi động lại.
Các fleet một controller thông thường có thể dùng chế độ tắt mặc định.

## Dịch vụ RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Phương thức | Quyền xác thực | Tác dụng |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin hoặc dịch vụ control-plane | Điều phối, lý do quyền hạn, epoch, leader đang quan sát được và độ tươi của lease |
| `stepDown()` | administrator | Tự hạ cấp cục bộ, giải phóng epoch này và đợi một khoảng thời gian lease trước khi cạnh tranh lại |
| `isLeader()` | viewer/operator/admin hoặc dịch vụ control-plane | Cho biết controller này hiện có quyền cấp tươi đã được xác nhận hay không |

```bash
omnitron cluster status
omnitron cluster step-down
```

Trạng thái bao gồm `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` và
các thao tác bên nhận được backend này hỗ trợ trong `fencedOperations`.
Hãy dùng `omnitron --json cluster status` trong tự động hóa. `participant` phân biệt giữa
controller, worker đã đăng ký và daemon độc lập. Các worker báo cáo định danh
đã đăng ký của chúng. Một nút ngang hàng cũ không có dịch vụ chẩn đoán sẽ trả về trạng thái tham gia không xác định
và mã thoát CLI khác 0. Bước kiểm tra tiền điều kiện khôi phục kiểm tra riêng biệt năng lực của
process owner và các bằng chứng được giữ lại.
`term` là một chuỗi epoch thập phân, hoặc `null` khi chưa quan sát thấy quyền hạn nào.
Một quan sát đã hết hạn sẽ không có `leaderId`. Trường `votedFor` trước đây đã bị loại bỏ.
CLI báo cáo cùng quyền hạn và lý do giống như thông tin trả về cho phần chẩn đoán nút trên Console.

Nếu không thể xác nhận việc giải phóng lease, lệnh step-down sẽ báo lỗi; controller
cục bộ vẫn bị hạ cấp và lease trong cơ sở dữ liệu hết hạn bình thường. Nó không bao giờ
khẳng định rằng một controller khác đã tiếp quản. Việc tắt tiến trình cũng
vô hiệu hóa các kết quả giành quyền/gia hạn đang chờ trước khi giải phóng quyền hạn.

### Ranh giới nâng cấp {#upgrade-boundary}

Hãy chuẩn bị phần mở rộng schema bổ sung và lưu giữ một artifact khôi phục (rollback) đã được xác minh
trước khi thay thế backend. Các tiến trình master/slave hiện có không cần bật điều phối
cluster. Không trộn lẫn các controller bầu chọn ngang hàng cũ và các controller
dùng lease trong cùng một control plane đang bật: hãy tắt cơ chế bầu chọn cũ trên tất cả
các thành viên tham gia trước khi tiếp nhận chế độ điều phối mới. Riêng thay đổi này
không tự chuyển các workload đang chạy cũng như không chứng minh rằng việc chuyển đổi dự phòng có trạng thái là an toàn.

## Đồng bộ cấu hình — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon tạo một trình theo dõi mã băm cấu hình khi quá trình khởi động cluster thành công trên một controller.
Trình theo dõi cung cấp các hàm trợ giúp so sánh và đồng bộ hóa. Việc phân phối tự động
các tệp ecosystem giữa các controller không được gắn vào quá trình khởi động daemon. Hãy cấp phát
độc lập các khai báo đã được rà soát lên từng controller.

## Dịch vụ RPC `OmnitronFleet` — danh mục nút {#omnitronfleet-rpc-service--node-inventory}

Khác với cluster. Một fleet là bất kỳ tập hợp các nút đã đăng ký nào;
chúng không cần bầu chọn leader.

| Phương thức | Quyền xác thực | Tác dụng |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Tất cả các nút fleet đã đăng ký |
| `getNode({nodeId})` | viewer | Một nút theo id |
| `getSummary()` | viewer | Trạng thái tổng hợp, số lượng |
| `registerNode(registration)` | operator | Thêm một nút vào fleet |
| `removeNode({nodeId})` | operator | Xóa nút |
| `setRole({nodeId, role})` | operator | Thăng cấp / hạ cấp |
| `drainNode({nodeId})` | operator | Đặt lệnh giữ phân bổ tại endpoint (`{ success, drainRevision }`); các tiến trình đang chạy vẫn hoạt động |
| `resumeNode({nodeId, drainRevision})` | operator | Xóa lệnh giữ phân bổ khi nhịp tim của nút còn tươi (`<= 30s`) và `drainRevision` khớp |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Xóa lệnh giữ phân bổ trên một nút đang ngoại tuyến và đánh dấu nút là ngoại tuyến |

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

`FleetSummary` cũng báo cáo `drainingNodes` bên cạnh số lượng nút trực tuyến/ngoại tuyến. Thao tác drain đặt lệnh tạm giữ tiếp nhận lên đúng endpoint đó (`host` không phân biệt hoa thường + `port`) để các phân bổ mới bỏ qua nó trong khi các workload đang chạy vẫn trực tuyến cho đến khi được di chuyển hoặc dừng một cách tường minh.

### Trạng thái sống của fleet {#fleet-liveness}

Bộ lập lịch master tự cập nhật hàng đã đăng ký của chính nó theo chu kỳ kiểm tra sức khỏe đã cấu hình. Trạng thái sức khỏe và kết nối từ xa đến từ các lượt kiểm tra đối với các nút đã đăng ký và các quan sát mesh đã xác thực. Bên gọi không thể cập nhật trạng thái sống của một nút bất kỳ chỉ bằng cách truyền ID của nó.

Ngưỡng phát hiện ngoại tuyến của fleet được điều khiển bởi
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(mặc định `90_000 ms`).

## `OmnitronNodes` — quản lý nút mở rộng {#omnitronnodes--extended-node-management}

Dịch vụ fleet nắm giữ sổ đăng ký trực tiếp; `OmnitronNodes` nắm giữ
**danh mục đã đăng ký** (các nút đã khai báo, thông tin xác thực SSH,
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
- **Triển khai & đăng ký trên Linux (admin)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` cùng với các thao tác phân phối,
  xem trước, chuyển tiếp và cặp người dùng (tổng cộng 56 phương thức công khai).

### Thanh thời gian hoạt động (uptime bar) {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` trả về
lịch sử sức khỏe được gom nhóm theo các phân đoạn thời gian. Ứng dụng web dùng
dữ liệu này cho các thanh khả dụng màu xanh/vàng/đỏ.

| Tham số | Mặc định (phương thức RPC) |
| ------- | -------------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 phút mỗi nhóm) |

Mỗi nhóm (bucket) báo cáo thời gian hoạt động ping / omnitron dưới dạng tỷ lệ `0.0–1.0`.
(Worker theo dõi sức khỏe của daemon giữ cửa sổ lưu trữ dài hơn
— `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — nhưng các tham số đó quản lý việc lưu trữ lượt kiểm tra, chứ không phải
cửa sổ mặc định của phương thức này.)

## Đồng bộ trạng thái — Dịch vụ `OmnitronSync` {#state-sync--omnitronsync-service}

Cơ chế sao chép master-slave. Các slave thu thập cục bộ các metric, log, trace và sự kiện cảnh báo. Master kéo theo lô qua kết nối Netron đã xác thực mỗi 15 giây, nạp (ingest) chúng, sau đó xác nhận (acknowledge) các ID đã được chấp nhận, trùng lặp hoặc bị loại bỏ rõ ràng. Các mục lỗi vẫn ở trạng thái chờ xử lý.

| Phương thức | Tác dụng |
| ------ | ------ |
| `drainBuffer({limit?})` | Phía slave: kéo dữ liệu đang chờ xử lý mà không cần đợi đồng bộ định kỳ |
| `ackDrained({ids, receipt?})` | Giải phóng các ID một cách nguyên tử (atomic) và ghi nhận kết quả đã commit, đã loại bỏ hoặc chưa xác minh của chúng |
| `getSyncStatus()` | Số byte/tuổi hàng đợi đo được, lịch sử biên nhận bền vững, tiến trình liên tục và các mất mát đã ghi nhận |

Đối với lịch sử được lưu giữ, sử dụng `readUnverifiedMetrics` và `acknowledgeReconciliation` thông qua [đối soát trên controller](#reconcile-historical-metric-receipts).
Các phương thức chỉ dành cho máy `issueAlertDrill` và `inspectAlertDrill` cung cấp
phần phía worker cho [bài diễn tập gửi cảnh báo](./observability.md#alert-drill).

### Thông tin xác thực kết nối {#connection-credentials}

Đối với các node đã đăng ký, controller luôn mở một SSH tunnel của Xec tới daemon và chỉ xuất trình bearer token của nó cho listener loopback dạng số. Riêng một cổng TCP công khai có thể truy cập được chỉ cho phép thực hiện liveness probe. Mesh dialer tích hợp sẵn cấp phát một thông tin xác thực `service_role` có thời hạn năm phút cho mỗi node. Nó gia hạn thông tin xác thực đó trên cùng peer Netron 30 giây trước khi hết hạn, gộp các lời gọi đồng thời và các lượt đọc heartbeat lại với nhau. SSH tunnel và các thao tác đang chạy vẫn được giữ nguyên. Node tự kiểm tra độc lập danh tính đã ký và thời hạn của nó trên mỗi lần gọi.

Quá trình gia hạn thông tin xác thực có thời hạn tối đa mười giây. Nếu thất bại, hệ thống sẽ ngăn việc điều phối thao tác đang chờ và kết nối lại bằng thông tin xác thực mới; nó không phát lại (replay) một thao tác thay đổi trạng thái (mutation) của ứng dụng. Chữ ký bị từ chối sẽ xóa khóa bí mật ký của node đang lưu trong bộ nhớ đệm, trong khi lỗi hết thời gian chờ truyền tải (transport timeout) không kết luận rằng khóa bí mật bị sai. Trạng thái mesh cung cấp `credentialExpiresAt`, `credentialRefreshedAt` và `lastCredentialError`, không kèm dữ liệu thông tin xác thực. CLI và Console phân biệt rõ giữa danh tính đã hết hạn và một kết nối đã xác thực hoạt động bình thường.

Hãy cập nhật master trước các node khi áp dụng thời hạn token theo từng lời gọi: các master phiên bản cũ hơn không thể gia hạn danh tính của peer đã được tiếp nhận. Một dialer tùy chỉnh có thể cung cấp `refreshCredential` và `expiresAt`; các thông tin xác thực không thể gia hạn yêu cầu thiết lập kết nối mới sau khi hết hạn. Một kết nối thuần chưa xác thực có thể kiểm tra trạng thái sống (liveness probe) nhưng không thể sao chép dữ liệu.

Xác thực mesh yêu cầu daemon từ xa phải xác nhận một principal `service_role` với thời hạn hữu hạn. Một lệnh ping chỉ chứng minh khả năng kết nối tới được. Việc đọc phiên bản bản phát hành để tiếp nhận (admission), thăm dò (poll) outbox và phát lệnh đều yêu cầu peer đã xác thực. Nhiều ID node đã đăng ký cùng trỏ tới một địa chỉ daemon sẽ khiến địa chỉ đó không khả dụng để điều khiển cho đến khi việc đăng ký được làm rõ không còn mơ hồ.

Các lượt triển khai stack sử dụng cùng host, cổng daemon đã đăng ký và ID node tùy chọn như mesh. Lỗi ở registry hoặc trust-store sẽ dừng quá trình triển khai trước khi điều phối SSH.

Đối với khởi tạo SSH ban đầu (bootstrap), hãy so sánh dấu vân tay (fingerprint) của host quan sát được với một bản sao đáng tin cậy độc lập trước khi phê duyệt. Hệ thống tự động hóa sử dụng pin đã đăng ký cho đúng host, cổng SSH và người dùng. Nếu không có pin, Xec yêu cầu một mục khớp sẵn có trong tệp `known_hosts` của tài khoản controller. Một máy mới cần có quyết định tin cậy rõ ràng trước khi có thể nhận thông tin xác thực. [Kiểm tra và phê duyệt khóa host.](./terminal.md#verify-the-host-before-connecting)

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
- Các slave đệm (buffer) những danh mục dữ liệu đã bật trong SQLite WAL cục bộ với `synchronous=FULL`. Hạn mức byte được cấu hình có thể đẩy bỏ (evict) các mục cũ nhất chưa được gửi; những mất mát này đều được ghi nhận.
- Việc kéo dữ liệu của master sẽ tiếp tục sau khi kết nối lại đã xác thực thành công; các mục lỗi vẫn được giữ trong bộ đệm.
- Cơ chế thử lại kết nối sử dụng exponential backoff; các tiến trình ứng dụng vẫn tiếp tục chạy độc lập.
- Các lô mang tính lũy đẳng (idempotent) — an toàn để thử lại.
- Giải quyết xung đột: dấu thời gian của master thắng đối với cấu hình; dữ liệu của slave
  chỉ được ghi thêm (append-only).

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

Nếu master ngoại tuyến, các ứng dụng trên slave vẫn tiếp tục hoạt động độc lập. Cơ chế sao chép
giữ lại dữ liệu tối đa theo hạn mức bộ đệm đã cấu hình. Khi master hoạt động trở lại, dữ liệu
đang chờ xử lý sẽ được xả dần ở các lượt quét tiếp theo; trạng thái cũng lưu giữ bằng chứng về mọi mất mát nếu có.

### Đọc riêng biệt kết nối, tồn đọng và trạng thái gửi {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` và trang chi tiết node trên Console sử dụng cùng một cách diễn giải
thông qua điểm vào an toàn cho trình duyệt `@omnitron-dev/omnitron/sync-reading`:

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

Một kênh RPC đã kết nối chỉ chứng minh khả năng liên lạc, không chứng minh việc sao chép dữ liệu. Cần có trạng thái mới
trước khi master báo cáo tiến trình. Một hàng đợi trống nghĩa là đã xả hết (drained); một
xác nhận gần đây cùng hàng đợi có tuổi thấp nghĩa là đang theo kịp (keeping up). Dữ liệu chờ xử lý lâu là đang đuổi kịp (catching up),
và hàng đợi không có xác nhận gần đây nghĩa là đang trễ (behind). Các khoảng thời gian được đo
trên node nguồn để hiện tượng lệch đồng hồ giữa các host không tạo ra độ trễ giả.

Các node mới báo cáo chính xác số byte payload UTF-8. `bufferSize` bao gồm các payload đang chờ xử lý;
`retainedBufferSize` bao gồm cả các mục đã giải phóng đang chờ theo chính sách lưu giữ. Cả hai giá trị này đều không phải là
kích thước trên hệ thống tệp của SQLite, các chỉ mục hay tệp WAL. Một singleton được duy trì bởi các
trigger giao dịch kết hợp với tìm kiếm theo chỉ mục (indexed seek) cung cấp trạng thái mà không cần quét
toàn bộ hàng đợi trên mỗi lần thăm dò. Các schema cũ sử dụng cơ chế dự phòng đo đạc trực tiếp.

Đối tượng tùy chọn `evidence` vẫn tồn tại qua các lần thay thế daemon và chu kỳ lưu giữ thông thường:

| Trường | Ý nghĩa |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Phạm vi của lịch sử đã ghi nhận; không suy diễn đảm bảo nào cho dữ liệu trước đó |
| `producedThrough` | Số thứ tự (sequence) cục bộ cao nhất được tạo ra trong bộ đệm này |
| `releasedThrough` | Chuỗi số thứ tự liên tục không còn ở trạng thái chờ; có thể bao gồm các mục bị loại bỏ hoặc bị đẩy bỏ |
| `committedThrough` | Các biên nhận payload bền vững liên tục tính từ `firstTrackedId`; dừng lại tại một mục đang chờ, chưa xác minh hoặc bị mất |
| `committedRows` | Các mục đã được xác nhận bởi lần commit cơ sở dữ liệu ban đầu hoặc lần đối soát gắn với payload sau đó |
| `discardedRows` | Các mục bị từ chối vĩnh viễn và được giải phóng sau khi đã ghi nhận việc từ chối |
| `unverifiedRows` | Các mục đã giải phóng nhưng không có bằng chứng payload bền vững |
| `evictedRows` | Các mục chưa được gửi đã bị xóa do giới hạn bộ đệm cục bộ |
| `lastCommittedAt`, `lastLossAt` | Các dấu thời gian được lưu bền vững cho các lần commit đã xác nhận và các mất mát đã biết |
| `reconciliation` | Các trường bổ sung sau `verifiedRows`, `restoredRows`, `lastReconciledAt` và phạm vi bằng chứng (`master` hoặc `source`) |

Giá trị `unverifiedRows` bằng 0 bao phủ kỷ nguyên (epoch) được ghi nhận này tính từ `firstTrackedId`.
Các hàng cũ hơn trong bộ đệm có thể có `syncOutcome = NULL` vì bộ tiếp nhận của chúng có từ trước khi
tính năng hạch toán biên nhận ra đời. Sự thiếu vắng đó không khẳng định dữ liệu đã được lưu bền vững hay đã bị mất;
chúng nằm ngoài ranh giới đối soát này và không được âm thầm chứng nhận.

Các trường số thứ tự này là chuỗi ký tự nhằm bảo toàn độ chính xác của số nguyên. Ranh giới
nằm trước mục được theo dõi đầu tiên có nghĩa là chưa có biên nhận liên tục nào được chứng minh.
Các bộ đếm áp dụng cho kỷ nguyên theo dõi đã nêu. Các mất mát vẫn tiếp tục hiển thị ngay cả khi
hàng đợi trở nên trống; việc khởi động lại hoặc một lượt dọn dẹp theo chính sách lưu giữ không được phép xóa chúng.

Master lưu bền vững kết quả của từng biên nhận trong cùng giao dịch với dữ liệu của nó.
Phản hồi bị mất và lô gửi lại vẫn giữ nguyên kết quả đó: một mục đã bị loại bỏ trước đó không bao giờ
trở thành bản trùng lặp đã commit. Nếu việc ghi nhận loại bỏ thất bại, nguồn vẫn giữ
mục đó ở trạng thái chờ. Bắt đầu từ migration `015_persistent_metrics`, các metric được
ghi thông qua adapter PostgreSQL của Titan ngay trong cùng giao dịch đó. Do vậy, các biên nhận thành công
chứng minh rằng cả payload lẫn bản ghi sổ cái của nó đều đã commit. Dấu
thời gian đo gốc và node nguồn đã xác thực được bảo toàn.

Trên các slave daemon đã cập nhật, adapter SQLite của Titan ghi lịch sử biểu đồ và
replication outbox trong một giao dịch duy nhất. Lỗi ghi outbox sẽ rollback cả hai;
các lần thử lại với cùng ID mẫu sẽ không đưa bản trùng lặp vào hàng đợi. Cơ chế này thay thế cho
watermark thăm dò vốn có thể bỏ sót các mẫu đến trễ. Chính sách lưu giữ biểu đồ không bao giờ xóa
các mục outbox chưa được gửi.

Các `unverifiedRows` trong lịch sử không được tự động nâng cấp trạng thái khi nâng cấp phiên bản. Một đích nhận
trong bộ nhớ (in-memory) cũ hơn có thể đã nhận giá trị mà không lưu bền vững các mẫu gốc
của chúng. Các node cũ có thể nhận các biên nhận bền vững mới ngay lập tức, nhưng cần bản cập nhật
backend của riêng chúng để có được outbox cục bộ nguyên tử. Giới hạn bộ đệm và các bộ đếm mất mát đã biết
vẫn tiếp tục được áp dụng; xem [chẩn đoán lưu trữ bền vững metric](./observability.md#metric-persistence-and-confirmation).

### Đối soát các biên nhận metric lịch sử {#reconcile-historical-metric-receipts}

Sử dụng `omnitron --json node reconcile <node>` để kiểm tra các mục metric đã được giải phóng nhưng
vẫn còn lưu giữ. Thêm `--restore` khi có chủ định sửa chữa phần lịch sử đã xác định.
Các trang được giới hạn theo số mục và số byte, cố định epoch/ranh giới nguồn, và trả về
một con trỏ keyset (keyset cursor). Quá trình thu thập và sao chép thông thường vẫn tiếp tục diễn ra độc lập.

Một mẫu chỉ khớp khi tên metric, ứng dụng, node nguồn, nhãn (labels),
dấu thời gian gốc và giá trị của nó đều khớp. Các biểu đồ đã lấy mẫu lại (resampled) không phải là mẫu nguồn chính xác.
Việc tái sử dụng một danh tính với nội dung khác sẽ làm giao dịch thất bại. Lịch sử bị thiếu
được khôi phục bằng chính danh tính mẫu ổn định và adapter PostgreSQL của Titan giống như
quá trình nạp thông thường. Việc khôi phục một điểm dữ liệu cũ không thay thế giá trị gauge mới nhất.

Nhật ký `sync_reconciliations` của master ghi lại một bằng chứng mới là `present` hoặc `restored`,
mã băm payload, danh tính mẫu, epoch nguồn, kết quả sổ cái ban đầu,
ID biên nhận và thời điểm xác minh. Các mẫu được khôi phục, bằng chứng và bộ đếm tổng hợp
được commit cùng nhau. Khẳng định `sync_ingested` ban đầu được giữ nguyên: một lần sửa chữa ở thời điểm hiện tại
không chứng minh rằng bộ tiếp nhận cũ đã commit dữ liệu tại thời điểm gửi ban đầu.

Ở phía nguồn, bằng chứng phải khớp với payload bất biến vẫn còn được lưu giữ và epoch tương ứng.
Nhật ký của nó, việc giảm `unverifiedRows` và tăng `committedRows`
được commit trong một giao dịch SQLite WAL/FULL duy nhất. Thao tác xác nhận đặt chỗ
luồng ghi SQLite trước khi đọc snapshot nguồn, nhờ vậy việc nạp dữ liệu trực tiếp đồng thời
không thể làm mất hiệu lực một lượt nâng cấp từ đọc sang ghi bị trì hoãn. Các trường `syncOutcome` và `syncedAt` ban đầu
không thay đổi. Các trang lặp lại và phản hồi bị mất không thể đếm hoặc khôi phục một mục
hai lần. Hãy thử lại cùng con trỏ đó sau khi gặp lỗi; không cần đặt lại hàng đợi hay khôi phục cơ sở dữ liệu.
Các danh mục khác, payload đã bị dọn bỏ, các mục bị từ chối, nội dung xung đột
và epoch khác không thể được chứng nhận qua luồng khôi phục metric này.

Nhật ký tùy chọn này có lịch sử `sync_reconciliation_migrations` được kiểm tổng (checksum) riêng,
sử dụng trình chạy migration công khai của Omnitron thông qua Titan/Kysera. Nó thêm
hai bảng và giữ nguyên registry cốt lõi. Một worker đã được rà soát và xây dựng từ
cùng mã nguồn có thể đối soát một node cũ song song với daemon đang chạy của nó mà không
làm thay đổi quyền sở hữu ứng dụng hay các service unit. Hãy cố định phiên bản (pin) và xác minh worker, sử dụng
các phụ thuộc native sẵn có của node, và thử mở lại cơ sở dữ liệu của nó bằng
runtime cũ trước. CLI thông thường sử dụng RPC và không bao giờ tự ngầm cài đặt worker.

Quá trình khôi phục tuân thủ `monitoring.metrics.historyMaxAge`; dữ liệu đã từng commit nhưng bị thiếu
sau thời hạn lưu giữ sẽ không bị âm thầm phục hồi lại. Một bằng chứng chỉ ghi nhận một lần commit trong quá khứ, không phải
việc lưu giữ payload vô thời hạn hay tính khả dụng của bản sao/bản sao lưu. Các nhật ký bằng chứng lưu giữ
mã băm và danh tính độc lập với chính sách lưu giữ biểu đồ và hàng đợi, mà không lưu toàn bộ
payload. Khi vẫn còn bất kỳ khoảng trống lịch sử chưa giải quyết hoặc mất mát đã ghi nhận nào,
ranh giới liên tục sẽ giữ ở mức thận trọng và có thể dừng lại ở mốc cũ. Nó chỉ
tiến qua vùng bất định đó khi tất cả các khoảng trống đã được xử lý và không còn mất mát đã biết nào.
CLI và Console phân biệt rõ số lượng đã xác minh/đã khôi phục với phần lịch sử chưa được giải quyết;
một nhật ký bằng chứng không đọc được vẫn là một lỗi chẩn đoán rõ ràng.

### Lịch sử trước biên nhận phân phối {#history-before-delivery-receipts}

Dữ liệu trước `firstTrackedId` không có bằng chứng phân phối bền vững ban đầu. Lệnh `node reconcile` thông thường cố tình chỉ hoạt động trong phạm vi ranh giới đã theo dõi. Một quy trình kiểm toán lịch sử lưu giữ riêng biệt có thể xác lập những gì hiện đang tồn tại mà không viết lại các khẳng định ban đầu hoặc lùi ranh giới đó về phía sau.

Sử dụng thứ tự sau khi khôi phục lịch sử cũ:

1. Bảo toàn các snapshot SQLite nhất quán trên các node nguồn của chúng trước khi cơ chế lưu giữ hàng đợi xóa thêm bằng chứng. Kiểm kê các snapshot cũ hơn và các bản sao lưu PostgreSQL; loại trừ các cơ sở dữ liệu xác thực và các bản ghi smoke-test tổng hợp.
2. Xác minh các danh tính nguồn chồng chéo dựa trên toàn bộ nội dung của chúng. Hợp nhất các snapshot lặp lại theo chuỗi bộ đệm gốc hoặc UUID của log. Ghi lại mã băm tệp nguồn, khoảng thời gian chính xác, số lượng hàng và mọi dải chuỗi bị thiếu.
3. Kiểm tra các trang giới hạn đối chiếu với đích đến. Một metric phải khớp với tên gốc, giá trị, dấu thời gian và các nhãn đã chuẩn hóa của nó. Một gauge được lấy mẫu lại không phải là phép đo gốc. Các log SQLite cũ lưu giữ độ chính xác đến mili giây thay vì chuỗi micro giây đã truyền: hãy so sánh ở độ chính xác được lưu giữ, bao gồm tất cả các trường có cấu trúc và số lượng bản ghi tương đương.
4. Chỉ khôi phục các bản ghi đủ điều kiện bị thiếu. `reconcileHistoryPage` sử dụng bộ điều hợp giao dịch PostgreSQL của Titan; payload, bằng chứng trang và bộ đếm tiến trình được commit cùng nhau với các thiết lập PostgreSQL bền vững. Giữ cho kênh truyền tải đã xác thực, runtime native và ngân sách bộ nhớ/trang được khai báo tường minh trong worker bảo trì đã được rà soát. Daemon không bao giờ cài đặt hoặc thực thi một worker như vậy một cách ngầm định.
5. Lặp lại thao tác so sánh nội dung chỉ đọc sau khi khôi phục. Bảo toàn các snapshot và báo cáo kiểm toán, bao gồm mọi dải chưa được giải quyết hoặc giới hạn về độ chính xác.

Các tệp thô có thể cung cấp thêm các sự kiện không có trong snapshot cơ sở dữ liệu. Hãy bảo toàn các tệp gốc trên host của chúng, bao gồm một dải byte cố định đối với các tệp đang hoạt động. Chỉ nhập các bản ghi có dấu thời gian tuyệt đối đáng tin cậy và danh tính sự kiện rõ ràng. Kiểm tra cả nội dung có cấu trúc đầy đủ lẫn thời gian và thông điệp của sự kiện hiện có trước khi chèn: sự không khớp metadata là một trường hợp chưa được giải quyết rõ ràng, không phải là sự cho phép thêm bản sao hoặc ghi đè lên hàng cũ. Giữ lưu trữ các dòng không có ngày tháng và các bản ghi nhiều dòng chưa hoàn chỉnh; số dòng vật lý không phải là số lượng sự kiện bị mất.

Sự trùng lặp thời gian/thông điệp chỉ có thể được giải quyết khi có thêm bằng chứng danh tính. Ví dụ, hai bản ghi vòng đời liền kề có thể mang các giá trị `workerId` khác nhau tại cùng một mili giây. Hãy so sánh các dòng gốc, mã băm của chúng và tất cả các trường đã lưu trước khi coi chúng là hai sự kiện riêng biệt. Chỉ riêng một giá trị metadata khác biệt không đủ để kết luận sự kiện đó bị thiếu hay chính sự kiện đó đã bị biến đổi.

Ghi lại một đợt khôi phục đã được rà soát dưới dạng một `HistoryManifest` mới với `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (từ `historyGapDigest`), `evidenceDigest` và một `explanation` ngắn gọn. Tham chiếu này phải khớp với một nguồn đã được xác minh trên cùng một node và danh mục, với số lượng khoảng trống dương đã biết bằng với số lượng dự kiến của nguồn mới. Manifest gốc và các bằng chứng trang vẫn giữ nguyên không đổi. Số lượng không xác định, dấu vân tay bị thay đổi, các đợt khôi phục cạnh tranh nhau và các bản ghi đã hết hạn không thể khép lại một khoảng trống. Chỉ giao dịch cuối cùng chứa đầy đủ mọi hàng dự kiến và chuỗi băm chính xác mới công bố bằng chứng khôi phục riêng biệt. Đây là các thao tác bảo trì đã được rà soát, không phải một RPC mới chấp nhận các cờ giải quyết tùy ý.

`sync_history_sources` lưu trữ các manifest bất biến và tiến trình; `sync_history_pages` lưu trữ các mã băm trang theo thứ tự và kết quả commit. Lịch sử migration có kiểm tra checksum riêng của chúng sử dụng trình chạy Omnitron/Titan/Kysera. Các trang tạo thành một chuỗi băm có digest cuối cùng và tổng số hàng phải khớp với manifest nguồn. Một phản hồi bị mất có thể phát lại cùng một trang; dữ liệu bị thay đổi, chuỗi bị đứt hoặc danh tính xung đột sẽ làm giao dịch thất bại. Một lần nhập một phần sẽ giữ nguyên trạng thái một phần một cách tường minh. Quá trình thu thập dữ liệu thông thường, các gauge trực tiếp, bộ đếm nguồn và quyền sở hữu ứng dụng không bị ảnh hưởng.

Kiểm tra độ bao phủ bằng `omnitron node check <node>` hoặc mở rộng mục **History before receipts · coverage and gaps** trong phần chẩn đoán node của Console. Cả hai đều đọc cùng một `history` DTO: khoảng thời gian nguồn, số hàng đã kiểm tra/dự kiến, số lượng hiện có/đã khôi phục, thời gian xác minh, độ chính xác dấu thời gian được lưu giữ và các khoảng trống tường minh. Một khoảng trống đã khôi phục sẽ hiển thị giải thích, thời gian xác minh và ID nguồn riêng biệt dưới mục `resolved`; các khoảng trống chưa được giải quyết vẫn tiếp tục hiển thị. Một dải nguồn đã được xác minh không chứng thực cho lịch sử trước đó. Số lượng hàng bị thiếu chưa biết vẫn là chưa biết; một hàng đợi rỗng không thể biến con số đó thành bằng không.

Tuân thủ chính sách lưu giữ đã cấu hình trong quá trình sửa chữa. Quá trình khôi phục metric từ chối các điểm vượt quá giới hạn lịch sử của nó. Các log bị thiếu nằm ngoài giới hạn log đã chọn được tính là `expiredRows` và vẫn nằm trong các bản lưu trữ nguồn được bảo toàn; chúng không được chèn lại chỉ để rồi bị cắt tỉa lần nữa. Bằng chứng commit mô tả một cuộc kiểm toán tại một thời điểm cụ thể, không phải sự lưu giữ vĩnh viễn của mọi payload. Các bản sao lưu cơ sở dữ liệu có thể chứng minh độc lập các UUID log hiện có và toàn bộ nội dung của chúng mà không cần tạo bản sao thứ hai trong bảng đang hoạt động.

### Các gói node native có thể tái tạo {#reproducible-native-node-bundles}

Chuẩn bị các bản cập nhật daemon native bên cạnh phiên bản đang chạy. Một gói bao gồm `package-lock.json` được cài đặt bằng `npm ci --omit=dev`; trình cài đặt từ chối mọi thay đổi đối với tệp lock đó trước khi xuất bản thư mục ứng viên. Các gói cũ hơn không có tệp lock vẫn giữ nguyên đường dẫn cài đặt của chúng, nhưng các phiên bản phụ thuộc bắc cầu của chúng không được đóng băng. Hãy đính kèm và xác thực tệp lock khi chuẩn bị một đợt triển khai hàng loạt (fleet rollout) có thể lặp lại.

Quá trình cài đặt và kích hoạt được tách riêng. Quá trình cài đặt xác minh mã băm của tệp lưu trữ, cài đặt vào một thư mục anh em mới, thực thi CLI của nó và ghi lại cây phụ thuộc kết quả. Việc tái sử dụng phiên bản đó sẽ xác minh toàn bộ biên nhận cài đặt của nó. Nó không sửa chữa trực tiếp tại chỗ bản phát hành đang chạy. Các phụ thuộc native phải được biên dịch và kiểm thử theo hệ điều hành, kiến trúc và runtime Node của máy đích; một runtime đóng băng trên macOS không phải là một gói dành cho Linux.

Một daemon vẫn đang sở hữu các tiến trình ứng dụng cần được khởi động lại có kiểm soát để thực hiện cập nhật toàn bộ node. Trước tiên, hãy thu thập chính xác danh mục ứng dụng đang chạy và đã dừng, chính sách khởi động dự án, phiên bản framework hiện tại, service unit, trạng thái riêng tư và hàng đợi sao chép. Mỗi ứng dụng phải khai báo xem các phụ thuộc của nó có độc lập hay không hoặc cung cấp một hợp đồng liên kết framework có thể đảo ngược. Xác minh cả liên kết ứng viên và việc khôi phục liên kết trước đó trên các bản sao cô lập trước khi bảo trì. Bảo toàn các bản phát hành ứng dụng, thông tin xác thực và dữ liệu trong quá trình rollback; không bao giờ khôi phục một cơ sở dữ liệu sao chép cũ đè lên các mục được thu thập sau thời điểm sao lưu.

Trước khi kích hoạt, Omnitron đọc các khai báo bootstrap trên đĩa của các ứng dụng trực tuyến trước đó bằng trình đọc cô lập của phiên bản ứng viên, tệp thực thi Node đang phục vụ, các tham số preload, thư mục làm việc và môi trường riêng tư. Nếu việc đọc thất bại, quá trình chuyển đổi sẽ bị từ chối trước khi bất kỳ tiến trình nào bị dừng hoặc phụ thuộc nào bị liên kết lại; CLI và Console nhận được cùng một lỗi nâng cấp. Biến môi trường vẫn nằm lại trên node và không được ghi vào danh mục kiểm kê hay biên nhận khôi phục. Các đường dẫn bootstrap giống nhau chỉ được kiểm tra một lần, các ứng dụng ngoại tuyến không được nhập vào, và các ứng dụng cổ điển vẫn được bảo đảm bởi các hợp đồng liên kết và kiểm tra sức khỏe của chúng. Quá trình đọc có tổng thời hạn là hai phút. Thao tác này xác thực trình nạp đối chiếu với các liên kết ứng dụng hiện tại; nó không thay thế việc kiểm thử các liên kết ứng viên trên các bản sao cô lập.

Việc đọc khai báo không nạp mọi module worker. Trước khi chuyển đổi một runtime ứng dụng cô lập hoặc được ghim, hãy xác minh toàn bộ đồ thị phụ thuộc npm vật lý cũng như các mã băm gói và native addon của nó. Một phụ thuộc được khai báo là `process`, `buffer` hoặc `events` là một gói npm ngay cả khi Node có module tích hợp sẵn cùng tên; một manifest thay thế bằng module tích hợp sẵn có thể vượt qua bước kiểm tra mã băm nhưng lại thất bại khi import chẳng hạn như `process/`. Hãy giữ trình xác minh và snapshot phụ thuộc của mỗi bản đăng ký cùng với các artifact của nó, đồng thời từ chối các snapshot không đầy đủ trước khi dừng ứng dụng.

Cập nhật từng node một. Xác minh trạng thái sức khỏe, xác thực RPC và tiến trình sao chép của mọi ứng dụng đang chạy trước đó trước khi chuyển sang node tiếp theo. Chỉ riêng một daemon đang chạy là không đủ để đáp ứng kiểm tra này. [Quy trình bàn giao backend](./backend-handoff.md) chỉ khả dụng sau một quá trình chuyển đổi chủ sở hữu thường trú được chuẩn bị riêng; một bản nâng cấp gói thông thường không âm thầm thay đổi quyền sở hữu tiến trình hay tài khoản hệ thống.

### Nâng cấp cuốn chiếu và thay thế cơ sở dữ liệu {#rolling-upgrades-and-database-replacement}

Nâng cấp master và các node một cách độc lập. Các master mới đính kèm một biên nhận có phiên bản với `committedIds` và `discardedIds`; các node cũ sẽ bỏ qua trường bổ sung này. Các node mới vẫn chấp nhận các xác nhận cũ và ghi nhận chúng ở trạng thái chưa được xác minh. Một worker chỉ đẩy dữ liệu tới một bộ thu tùy chỉnh cần hỗ trợ kéo dữ liệu có xác thực trước khi nâng cấp controller của nó. Kiểm tra trạng thái mesh mới nhất và một biên nhận mới trước khi tiếp tục đợt triển khai.

Các ID đang chờ xử lý hiện có được giữ nguyên trong quá trình migration SQLite. Các mục mới được thêm vào sẽ sử dụng một epoch bộ đệm ngẫu nhiên bền vững và số thứ tự trên đường truyền. Do đó, một cơ sở dữ liệu cục bộ mới không thể xung đột với các ID của cơ sở dữ liệu trước đó trong sổ cái của master. Một biên nhận từ một epoch khác sẽ bị từ chối. Việc khôi phục một snapshot cơ sở dữ liệu không tương đương với việc tạo một cơ sở dữ liệu mới: hãy khôi phục toàn bộ trạng thái của nó cùng nhau và phối hợp phát lại với master. Không sao chép các bảng hoặc đặt lại chuỗi theo cách thủ công.

Bằng chứng SQLite sử dụng trình chạy migration công khai của Omnitron, được hỗ trợ bởi Titan và Kysera. Các thay đổi lược đồ và lịch sử migration được commit cùng nhau. Quá trình migration mang tính bổ sung và không có cơ chế rollback tự động mang tính phá hủy. Các master cũ hơn có thể xác nhận các lô node mới, nhưng biên nhận của chúng vẫn ở trạng thái chưa được xác minh. Sau khi một node bắt đầu phát ra các ID có kèm epoch, việc hạ cấp tệp nhị phân của nó đòi hỏi một kế hoạch tương thích tường minh: một producer cũ hơn sẽ quay về dùng các ID dạng số và có thể gửi lại một mục đang chờ xử lý dưới một khóa sổ cái khác. Các kiểm tra tính tương thích của backend bao gồm cả sổ đăng ký migration của master và của node cục bộ. Migration `014_replication_receipts` của master đánh dấu các kết quả lịch sử là chưa được xác minh vì các lần hủy bỏ trước đó không thể suy luận một cách đáng tin cậy. Sổ cái chống trùng lặp có một cửa sổ lưu giữ; nó không phải là một kho lưu trữ chính xác một lần không giới hạn.

## Triển khai bản cập nhật hệ thống Linux {#linux-system-delivery}

Một máy chủ Linux đã đăng ký có thể nhận operator đủ điều kiện và kế hoạch máy chủ trong khi các dịch vụ hiện tại của nó vẫn tiếp tục chạy. Hãy xem việc truyền tải và kích hoạt là hai bước phê duyệt tách biệt. Sử dụng tài khoản quản trị viên và lưu giữ các ID hộp thư đến, mã băm manifest và bản đánh giá ban đầu cho từng máy chủ.

| Giai đoạn | Lệnh | Bằng chứng cần lưu giữ |
| --- | --- | --- |
| Xác định máy chủ | `omnitron fleet rollout delivery-recipient <node>` | Thông tin đăng ký quản trị đã ghim. Lệnh này đọc bản ghi trên bộ điều khiển mà không cần liên hệ tới nút. |
| Chấp nhận gói lưu trữ bộ nhận | `omnitron fleet rollout import-receiver-catalog <directory>` | Bản đánh giá danh mục cục bộ của gói lưu trữ gốc và bằng chứng thẩm định độc lập. |
| Gắn kết bộ nhận | `omnitron fleet rollout import-receiver <binding>` | ID hộp thư đến cục bộ và manifest cho bên nhận đã chọn. |
| Cài đặt bộ nhận | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` trả về một mã băm. `install` và `inspect` yêu cầu mã băm đó cùng với manifest gốc. Hạn mức dung lượng trước khi truyền tải và sau khi giải nén sẽ dự trữ `runtimeReserveBytes` (1/64 dung lượng, 1–8 GiB) cộng thêm phần cho gói lưu trữ, trình xác minh, mã nguồn, bản sao và phần làm tròn trên `/root` và `/root/.omnitron-maintenance/runtime/releases` (khi có đầy đủ số đo dung lượng, các lần từ chối do thiếu hụt sẽ ghi kèm số byte thiếu chính xác theo từng vai trò). Các lần từ chối dự trữ trước khi sao chép đã được xác nhận sẽ ghi nhận `runtime-copy-refused` (`copy-refused.json`, nhật ký kiểm tra `refused-before-copy`); một khe trống có kết quả chưa xác định sẽ ghi nhận `passive-receiver-vacancy` (`replayAuthorized: false`). Sử dụng `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` với một trình kiểm tra độc lập đã cài đặt để hoàn tất một bộ nhận thụ động chưa được xử lý xong mà không phải chạy lại quá trình cài đặt ban đầu. Việc thu hồi một lượt tải lên bộ nhận thụ động sẽ ghi nhận biên nhận bền vững `upload-retired.json` để các lần chuẩn bị danh mục tiếp theo chỉ chạy `verify-tree` trên các khe đã thu hồi trước khi quay về phương thức truyền tải danh mục thông thường. Quá trình cài đặt giữ nguyên lựa chọn runtime hiện tại. |
| Nhập operator hoặc kế hoạch | `omnitron fleet rollout delivery-import <binding>` | Một hộp thư đến cục bộ và manifest riêng biệt cho mỗi lần truyền tải. |
| Truyền tải dữ liệu đầu vào | `omnitron fleet rollout delivery <operation> <inboxId>` | Lưu giữ mã băm bên nhận từ `review`. Sử dụng mã băm này cho `operator` hoặc `plan` và cho `inbox-status` hoặc `inspect` sau đó. Quá trình chuẩn bị danh mục hạt nhân (`stageCatalogRuntime`) tái sử dụng tệp `runtime.tgz` được lưu giữ của một bộ nhận thụ động đã xác minh qua stdin mà không cần tải lên lại các byte giống hệt nhau. |
| Đánh giá chuyển đổi | `omnitron fleet rollout system-transition prepare <inboxId>` | Sử dụng hộp thư đến của **kế hoạch**, manifest của nó, bản đánh giá bên nhận và phiên bản lựa chọn native. Kiểm tra các stack trả về cùng số lượng ứng dụng và container trước khi phê duyệt. |
| Quan sát, niêm phong hoặc xác thực lại một chuyển đổi trực tiếp | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` xác thực các bản xem trước runtime được lưu giữ và cấu hình khởi động khôi phục đã lưu (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` hiển thị một chẩn đoán giới hạn `refusal-<hostReview>-<uuid>.json` khi thất bại mà không lặp lại bước chuẩn bị; `observe-external --review <sha256>` đối soát một bản cài đặt trực tiếp đã hoàn tất độc lập trên một kế hoạch schema-5 chưa được thử bằng cách sử dụng mã băm biên nhận `runtime update status --journal` đã được máy chủ chấp nhận; `system-seal` (hoặc `xec update seal-deploy`) niêm phong một quá trình chuẩn bị trực tiếp chưa được xác nhận thông qua một operator đã xác minh độc lập mà không khởi chạy bản thay thế; `system-revalidate` (hoặc `xec update revalidate-deploy`) gia hạn một lần lựa chọn khởi chạy stack được bảo toàn đã niêm phong thông qua một operator gia hạn độc lập với các mục ghi nhận thử/xác nhận/kiểm chứng bền vững (`node.system-transition.revalidate.<op>`). |
| Cặp trình quản lý người dùng Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Đăng ký chỉ đọc (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), đặt gói lưu trữ operator trình quản lý người dùng đủ điều kiện (`xec host-operator --user-pair`), quan sát và truyền tải một kế hoạch `userDeploymentPolicy` schema-1, và thực thi hoặc quan sát lệnh cặp người dùng thường trú đã được phê duyệt (`xec update deploy <policy>` với `kind: 'user'`). |

Đây là tên các lệnh. Hãy sử dụng `--help` của CLI đã ghim để xem các tham số đầu vào bắt buộc.
Chỉ có `apply` của quá trình chuyển đổi mới có thể yêu cầu thực hiện chuyển đổi đã đánh giá. Cả `apply`
và `recover` đều yêu cầu mã băm chuẩn bị ban đầu trong `--review`, bên cạnh
mã băm bên nhận trong `--recipient-review`.

### Cấp phép một máy chủ Linux trống làm slave thường trú {#commission-empty-linux-slave}

Đối với một máy chủ systemd **Debian hoặc Ubuntu x86-64** sạch có điểm cuối SSH `root` đã đăng ký (khóa máy chủ đã ghim và các công cụ cấp thuê cơ bản `flock`, `timeout`, `sync` — không yêu cầu Node, npm toàn cục hay bản checkout dự án), bạn có thể xuất bản bản phân phối Linux x64 `v24.10.0` đã xác minh một lần trên bộ điều khiển và cài đặt từ [Console → Nodes](./console.md#nodes):

1. Trên bộ điều khiển (chạy dưới phiên bản Node của một native SDK đã được
   xác minh độc lập tại `$OMNITRON_HOME/runtime/releases/<readerArtifact>`,
   với tệp tarball `@xec-sh/linux-fs` `0.13.10` đã ghim), thẩm định và xuất bản
   chính xác bản phát hành đó vào `$OMNITRON_HOME/initial-node-catalog/<artifact>`
   (`inventory.json` và `verify-tree` với quyền `0600` trong thư mục `0700`;
   trả về `activationAuthorized: false` và không bao giờ liên hệ tới máy đích):

   ```sh
   # Qualify via CI, download (resumable with the same private 0700 --work dir), and publish:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --previous "$PREVIOUS_COMMIT" --work "$PRIVATE_WORK_DIR" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"

   # Or publish an already-qualified sealed Linux x64 runtime directory:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --source "$SEALED_LINUX_DIR" --artifact "$LINUX_ARTIFACT_SHA256" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"
   ```

2. Mở **Console → Nodes → Install Omnitron** trên nút đã đăng ký và
   xác nhận. Trong một lượt cấp thuê triển khai Xec có thể gia hạn, bộ điều khiển xác minh
   hệ điều hành/kiến trúc/systemd/dung lượng đĩa dự trữ và đảm bảo chưa có các unit Omnitron trước đó,
   cài đặt các gói cơ sở còn thiếu qua `apt-get`, tạo tài khoản `omnitron` đã khóa
   với thư mục chính `0700` `/var/lib/omnitron-node` và systemd linger,
   truyền tải và xác minh runtime qua `bootstrapReceiver`, thực thi
   chuỗi 3 bước cặp hệ thống ban đầu bên dưới, xác nhận cả ba PID vai trò
   (`ownerPid`, `guardianPid`, `backendPid`) và tình trạng hoạt động của daemon, đăng ký
   `/root/.omnitron/bin/node` và `config.json` cho các bản cập nhật được quản lý, kích hoạt
   `omnitron-owner.service` và `omnitron-daemon.service` để tự khởi động lại sau khi reboot, và
   dọn dẹp vùng chuẩn bị tạm thời trong khi vẫn giữ lại trình xác minh.

Nếu Docker không cần quyền root (rootless Docker) đã chạy sẵn cho tài khoản dịch vụ
(`/run/user/<uid>/docker.sock`), bước chuẩn bị hệ thống đầu tiên sẽ ghim `DOCKER_HOST`
đã xác minh của nó vào bên trong bản ghi giám sát riêng tư; nếu Docker hoàn toàn chưa được cài đặt
trên một slave ban đầu chưa qua sử dụng và không có tải công việc nào,
[`DockerHealthIndicator`](./observability.md#dockerhealthindicator) sẽ báo cáo
`healthy` (`source: 'not-required'`) cho đến khi Docker hoặc một tải công việc được đưa vào.

Khi cấp phép thủ công một máy chủ Linux trống (với cả hai trình quản lý systemd
hệ thống và người dùng đều báo cáo vắng mặt `omnitron-owner.service` và
`omnitron-daemon.service`), hãy chạy trực tiếp ba bước tách biệt sau:

1. Dưới tài khoản dịch vụ chuyên dụng không có quyền root (với `OMNITRON_HOME` bằng
   `~/.omnitron` của tài khoản đó), kiểm tra và chỉ ghi chính sách slave thường trú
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
   một môi trường sạch với `HOME=/root` và không có `OMNITRON_HOME`, `NODE_OPTIONS` hay
   `NODE_PATH`), đánh giá, cài đặt hoặc quan sát cặp unit `/etc/systemd/system`
   đã dừng (ghi các dấu hiệu vào `/var/lib/omnitron-system-pair` và thoát với mã
   `1` khi ở trạng thái `partial`):
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

Để thay thế nguội trực tiếp không cần giám sát từ A→C cho cả ba vai trò trên Linux systemd
(bao gồm systemd 249, sử dụng các đối số `systemd-run` nguyên văn), hãy dùng
`xec update deploy <policy>` hoặc `xec update host-auto <policy>` khi ứng viên C
công bố `directPairRestartProtocol: 1` (được thẩm định trên Node `22.23.4` hoặc `24.10.0`
với hai biên nhận build native liên tiếp `[A, C]`, diễn tập khôi phục tự động
sau 3 lần kiểm tra không đạt trạng thái khỏe mạnh trong ít nhất 30 giây). `xec update deploy` lưu trữ bền vững
`acceptedUnits` (dấu vân tay SHA-256 của unit owner/guardian) trong `operation.json`
cho lần đăng ký chính sách tiếp theo, hỗ trợ `releaseTrees` trong chính sách để xác minh
các di chuyển cây ứng dụng đã phê duyệt trước khi chuẩn bị, khi chấp nhận và khi
khôi phục, đồng thời chỉ dọn dẹp các tệp `runtime.tgz` trùng lặp trong hộp thư đến đã xác minh sau khi
chấp nhận bền vững (trong khi các lần cài đặt bộ nhận kế nhiệm thông thường với `receiverRetentionProtocol: 1`
chỉ thu hồi các bản `source/` và `runtime.tgz` trùng lặp của lượt tải lên trước đó trong
thời hạn cấp thuê khi vẫn còn đủ ngân sách RPC, không bao giờ thực hiện khi chạy `inspect`, và sau
các bản cập nhật nguội phạm vi hệ thống hoặc người dùng Linux đã được xác nhận, bộ điều khiển tự động
suy xuất các cạnh triển khai được chấp nhận liên tiếp và điều phối một lượt cấp thuê lưu giữ riêng biệt
— `service system-transition retire --retention <hex>` hoặc
`service user-pair-retention --request <hex>` — xác minh cả bốn kho SQLite cục bộ,
các tiến trình đang chạy và các thành phẩm hiện tại/khôi phục/khởi tạo trước khi
tách và gỡ bỏ runtime bị thay thế cũng như ghi nhật ký kiểm tra
`node.runtime.retention`). Trước khi truyền tải các thành phẩm lớn, hãy kiểm tra mức sử dụng đĩa
đã cấp phát trên máy chủ bằng `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(tạo một Pipeline chỉ đọc kiểm tra mã ghim SSH trước khi chạy GNU `du` giới hạn ở mức ưu tiên nhàn rỗi,
hoặc `df` kiểm tra dung lượng/inode cho `/` và `/home` với
`--tree capacity`). Đối với các máy chủ trình quản lý người dùng Linux (`kind: 'user'`), hãy kiểm tra
chỉ đọc máy chủ đã đăng ký bằng `omnitron --json fleet rollout user-enrollment <file>`,
đăng ký gói lưu trữ operator đã xác minh vào
`$OMNITRON_HOME/user-pair-operators/<review>` bằng
`xec host-operator <commit> ... --user-pair [--native-archive <file>]`, và chạy
`xec update deploy <policy>` để chuẩn bị backend trong một lần đánh giá duy nhất,
tạm giữ/xác minh/giải phóng gateway được ghim theo bản phát hành/bên nhận
(`omnitron stack maintenance --user-hold <hex>`), bàn giao cặp người dùng thường trú
(`verifyManagedBoot`), và thu hồi sau khi chấp nhận tối đa một bản sao `.install-<token>`
chưa xuất bản của trình cài đặt đã ngừng hoạt động được thu hồi trước đó. Sử dụng
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
để tách biệt việc tải xuống gói lưu trữ khỏi khóa trình đọc đối chiếu với một tệp `NATIVE.json` đã đánh giá
hoặc tái sử dụng tệp ZIP GitHub Actions riêng tư đã xác minh,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`
để niêm phong một quá trình chuẩn bị trực tiếp chưa được xác nhận mà không chạy lại nó,
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]`
để gia hạn một lần lựa chọn khởi chạy stack được bảo toàn đã niêm phong thông qua một operator
gia hạn độc lập,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`
để thu hồi một mục `pending: 'prepare'` cũ trong nhật ký cục bộ sau một
lần cài đặt trực tiếp đã chấp nhận hoặc di chuyển lịch sử đã xác minh (không bao giờ dùng cho một
lần áp dụng chưa chắc chắn), và `xec host-client` để tạo trình khởi chạy `0700` hạ quyền root qua
`runuser` cho CLI đã chọn của tài khoản dịch vụ.

**Nếu một phản hồi bị mất**, hãy giữ nguyên hộp thư đến đó. Đối với việc cài đặt bộ nhận, hãy sử dụng
`receiver inspect`. Đối với việc truyền tải thụ động, hãy đối chiếu `delivery inbox-status`
với `delivery inspect`. Đối với một quá trình chuyển đổi, hãy kiểm tra `system-transition status` /
`observe` cùng các biên nhận thực thể và
operator ban đầu trước khi cân nhắc khôi phục. Việc gửi thêm một yêu cầu áp dụng khác
có thể làm gián đoạn quá trình chuyển đổi vốn đang diễn ra.

### Nơi host đảm nhận xử lý {#linux-host-operations}

Trên máy nhận, `omnitron service system-delivery` kiểm tra endpoint đã đăng ký, tài khoản và thực thể vật lý trước khi nhận tệp; `omnitron service receiver-completion` và `omnitron service receiver-retention` xử lý việc hoàn tất nhận thụ động và dọn dẹp các bản tải lên trước đó; `omnitron service system-preview` đọc cả các bản xem trước runtime được giữ lại lẫn các kiểm tra khởi động rollback đã lưu dưới tài khoản dịch vụ; và `omnitron service system-transition` (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`, `retire` với `--retention <hex>`) giám sát quá trình chuyển đổi cặp systemd đã được rà soát (với lệnh ẩn `omnitron service system-seal` niêm phong các chuẩn bị trực tiếp chưa được xác nhận và lệnh ẩn `omnitron service system-revalidate` gia hạn một lần lựa chọn khởi chạy stack được bảo toàn đã niêm phong). Đối với việc đưa vào vận hành host trống, tài khoản chuyên dụng chạy `initialize-system-slave` và `publish-initial-system-plan`, còn quản trị viên root chạy `system-pair-initial`. Đối với các host dùng Linux user-manager, `omnitron service user-enrollment` (chỉ đọc), `omnitron service user-operator`, `user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`), worker ẩn `omnitron service user-pair-maintenance` và worker ẩn `omnitron service user-pair-retention` đảm nhận việc đăng ký chỉ đọc, bố trí operator theo lease, gắn kết kế hoạch, giữ cổng gateway, thực thi dùng một lần và thu hồi runtime đã bị thay thế. Cơ chế đối soát phía host có thể kiểm tra một thao tác bị gián đoạn. Việc khởi động tiến tới sau khi thay thế từ bên ngoài đòi hỏi một digest `review-forward` riêng biệt. `omnitron service system-transition-worker` là một worker ẩn được khởi chạy bởi cơ chế chuyển đổi. Không được gọi trực tiếp lệnh này bằng tay.

Xem [hướng dẫn nâng cấp host 0.4.51](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md), [hướng dẫn hoàn tất phía máy nhận](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/receiver-completion.md), [hướng dẫn triển khai](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/DEPLOYMENT.md) và [hướng dẫn dung lượng cluster](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/CLUSTER-CAPACITY.md) để biết đầu vào thẩm định, điều kiện tiếp nhận, chính sách dung lượng replica và quy trình khôi phục.

### Dung lượng cluster và tiếp nhận cuốn chiếu {#cluster-capacity-and-rolling-admission}

Khai báo trường tùy chọn `capacity` (`StackCapacity`) trên một stack trong `omnitron.config.ts` để tính toán số replica cần thiết (`serving + reserveNodes` dựa trên số kết nối đỉnh, số request mỗi giây đỉnh và khoảng dự phòng) cùng chi phí host tối thiểu tùy chọn. Các đợt triển khai cluster cuốn chiếu sẽ tự động tạm dừng nếu còn lại ít hơn `required - 1` host sẵn sàng khác (với các quan sát có tuổi `<= 30s`), ưu tiên migration owner trước rồi đến các slot trống hoặc đã dừng đã được xác nhận, và cố định việc cấp phát cơ sở dữ liệu Redis trên toàn stack trước khi chọn từng node. Kiểm tra và chuẩn bị trước các phần bổ sung bằng lệnh `omnitron topology capacity <project> <stack> [--draft]`.

## Mô hình đa vùng (multi-region) {#multi-region-patterns}

Sử dụng một cluster ID và cơ sở dữ liệu thẩm quyền riêng biệt cho mỗi vùng độc lập. Một control plane duy nhất xuyên vùng đòi hỏi mọi thành phần tham gia phải kết nối được tới cùng một primary có quyền ghi trong phạm vi ngân sách lease của nó. Các node được quản trị độc lập có thể sử dụng danh mục fleet và cơ chế sao chép mà không cần tham gia vào một cluster.

## Mất kết nối và chuyển đổi dự phòng cơ sở dữ liệu {#connectivity-loss-and-database-failover}

Một controller bị phân tách mạng sẽ mất thẩm quyền khả dụng khi việc gia hạn thất bại hoặc thời hạn cục bộ đã trôi qua. Một worker không thể đọc từ primary có thẩm quyền sẽ từ chối một hiệu lực dừng mới. Một standby chỉ đọc không thể cấp quyền cho một lệnh dừng. Sau khi khôi phục cơ sở dữ liệu, hãy so sánh lịch sử lease đã khôi phục với các epoch được các máy nhận chấp nhận. Một epoch cũ hơn hoặc một incarnation xung đột ở cùng epoch đều đòi hỏi phải đối soát. Hãy giữ nguyên các application owner hiện có và kiểm tra biên nhận của các node trước khi thử lại một thao tác dang dở.

## Vận hành {#operations}

| Mục tiêu | Lệnh |
| -------- | ---- |
| Kiểm tra trạng thái cluster | `omnitron cluster status` |
| Giải phóng quyền lãnh đạo hiện tại (quản trị viên) | `omnitron cluster step-down` |
| Đăng ký một node | `omnitron node add --name N --host H ...` |
| Kiểm tra tất cả các node | `omnitron node check` |
| Liệt kê thành viên fleet và các hold | `omnitron fleet list` |
| Đặt hold bố trí (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Khôi phục một thành viên đã drain | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Giải phóng một thành viên đã drain đang ngoại tuyến (quản trị viên) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Kiểm tra kết nối từng node | `omnitron node check <id>` |
| Diễn tập gửi cảnh báo | `omnitron node alert-drill <node> [--reconnect]` |
| Đối soát metrics của worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Trạng thái fleet | `omnitron fleet status` |
| Sức khỏe fleet | `omnitron fleet health` |
| Metrics của fleet | `omnitron fleet metrics` |

## Các mô hình cần tránh (anti-patterns) {#anti-patterns}

- **Coi một leader đã quan sát được là căn cứ cấp quyền cho hiệu lực về sau.** Cần yêu cầu một epoch hiện hành tại giao dịch cơ sở dữ liệu hoặc tại máy nhận từ xa.
- **Dùng cơ sở dữ liệu độc lập cho các controller trong cùng một namespace điều phối.** Tất cả các ứng viên tranh quyền phải dùng chung một nguồn thẩm quyền có thể ghi mà quá trình khôi phục của nó bảo toàn được các epoch.
- **Trộn lẫn cơ chế bỏ phiếu peer cũ với lease PostgreSQL.** Hãy chuyển đổi toàn bộ các thành phần tham gia đã bật thông qua một kế hoạch được rà soát trước khi tiếp nhận tác vụ cần điều phối.
- **Xóa các hàng lease đã hết hạn.** Việc này làm đặt lại các fencing epoch; hãy giải phóng quyền sở hữu mà không xóa lịch sử của nó.
- **Chờ pool/lock không giới hạn.** Hãy cấu hình thời hạn lấy kết nối từ pool hữu hạn; bản thân các thao tác lease đã giới hạn thời gian cho câu lệnh SQL và chờ lock.
- **Coi `OmnitronSync` như một RPC độ trễ thấp.** Đây là cơ chế sao chép theo lô với nhịp kéo mặc định từ master là 15 s. Đối với việc điều phối thời gian thực giữa các daemon, hãy dùng RPC trực tiếp tới dịch vụ tương ứng.
- **Chỉnh sửa `data/daemon-state.db` của slave và kỳ vọng nó sẽ lan truyền.** Các slave nằm ở tuyến sau cấu hình của master. Mọi chỉnh sửa sẽ bị ghi đè trong lần đồng bộ tiếp theo.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md#cluster-subsystem) — vị trí của cluster trong hệ thống
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronFleet`, `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — các trường cấu hình cluster
