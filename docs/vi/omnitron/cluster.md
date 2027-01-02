---
sidebar_position: 9
id: "vi/omnitron/cluster"
slug: "/vi/docs/omnitron/cluster"
title: "Cụm (Cluster) + Đội nút (Fleet)"
description: "Omnitron đa nút — bầu chọn leader, sao chép trạng thái và vận hành đội nút."
locale: "vi"
canonicalId: "omnitron/cluster"
canonicalSha256: "e1a5b329822f7466"
---

# Cụm (Cluster) + Đội nút (Fleet) {#cluster-fleet}

Khi bạn vận hành Omnitron trên nhiều hơn một nút, có hai phân hệ
phối hợp chúng: **cluster** (bầu chọn leader, tính nhất quán của
control plane) và **fleet** (danh mục nút, truy vấn liên nút).

Trang này trình bày cả hai phân hệ đó. Người vận hành đơn nút có thể bỏ qua — không phân hệ nào trong số này chạy nếu không bật `cluster.enabled: true` hoặc chưa đăng ký các nút fleet.

Đã được đối chiếu với `apps/omnitron/src/cluster/` và
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Để xem phần giới thiệu trực quan về owner, guardian, cấu trúc liên kết nút và các thuật ngữ trên Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Hai vai trò, hai tầng {#two-roles-two-layers}

| Tầng | Khái niệm | ID dịch vụ |
| ----- | ------- | ---------- |
| Cluster | Leader / follower trong một nhóm nhỏ các daemon | `OmnitronCluster` |
| Fleet | Danh mục nút, các thao tác fleet liên nút | `OmnitronFleet`, `OmnitronNodes` |
| Đồng bộ trạng thái | Sao chép theo lô giữa các daemon | `OmnitronSync` |

Một daemon ở `role: master` đóng vai trò là control plane. Một daemon ở
`role: slave` chạy tự chủ và đồng bộ ngược về master thông qua
`OmnitronSync`. Cơ chế điều phối cluster tùy chọn theo dõi thực thể đang nắm giữ lease cơ sở dữ liệu hiện tại qua
`OmnitronCluster`; cơ chế này không tự động chuyển giao quyền sở hữu ứng dụng.

## Khi nào dùng gì {#when-to-use-what}

| Cấu hình triển khai | Nên dùng |
| ----- | --- |
| Một máy đơn, không cần HA | Không dùng cái nào — mặc định `role: master`, không có cluster |
| Nhiều máy, không có khái niệm leader (mỗi daemon độc lập) | Fleet — đăng ký các nút, truy vấn xuyên suốt giữa chúng |
| Nhiều controller cần quan sát thẩm quyền dùng chung | Điều phối lease PostgreSQL tùy chọn; các tác động bên ngoài vẫn yêu cầu cơ chế fencing ở phía bên nhận |
| Đa vùng với các edge tự chủ đồng bộ về một master trung tâm | Fleet + mô hình vai trò master-slave (không cần cluster) |

## Điều phối lấy PostgreSQL làm nguồn thẩm quyền {#postgresql-authoritative-coordination}

`LeaderElection` hiện sử dụng provider tùy chọn
`@omnitron-dev/titan-database/coordination`. Một hàng trong bảng
`titan_database_leases` ghi lại danh tính controller, một incarnation mới cho
mỗi vòng đời tiến trình, một epoch dạng thập phân bền vững và thời điểm hết hạn được đo bởi PostgreSQL.
Migration `016_cluster_lease` tạo bảng này thông qua lớp facade migration của Omnitron.
Provider không tạo bảng trong quá trình khởi động.

Cơ chế này thay thế cho phần triển khai bầu chọn ngang hàng (peer-election) trước đây. `requestVote` và
`leaderHeartbeat` không còn là các phương thức RPC nữa. Bên gọi từ xa không thể tự tuyên bố mình
là leader, thay đổi term hoặc chặn các cuộc bầu chọn. Tất cả các phương thức RPC cluster còn lại
đều yêu cầu thẩm quyền đã được xác thực.

Việc giành quyền (acquisition) và gia hạn (renewal) được commit đồng bộ. Các ứng viên tranh chấp tuần tự hóa thông qua
cùng một hàng trong cơ sở dữ liệu; việc giải phóng lease giữ nguyên epoch thay vì xóa nó đi.
Chủ sở hữu mới sẽ nhận được một epoch cao hơn. Một quyền cấp đã hết hạn không thể được gia hạn, và chủ sở hữu cũ
không thể giải phóng lease của bên kế nhiệm. Chuỗi thập phân giúp bảo toàn các giá trị epoch vượt quá
phạm vi số nguyên an toàn của JavaScript.

PostgreSQL cung cấp [thao tác chèn nhận biết xung đột](https://www.postgresql.org/docs/current/sql-insert.html),
[khóa hàng](https://www.postgresql.org/docs/current/explicit-locking.html) và
[đồng hồ cơ sở dữ liệu](https://www.postgresql.org/docs/current/functions-datetime.html).
Tất cả các ứng viên phải sử dụng cùng một cơ sở dữ liệu có quyền ghi. Chính sách phục hồi/chuyển đổi dự phòng (recovery/failover) của nó
phải bảo toàn các epoch đã commit. Đây là cơ chế điều phối dựa trên cơ sở dữ liệu, không phải là một
Raft quorum độc lập hay một nhật ký lệnh Omnitron được sao chép.

### Thẩm quyền và cơ chế fencing tác động {#authority-and-effect-fencing}

Một worker chỉ tiếp nhận yêu cầu dừng stack được quản lý sau khi xác minh chữ ký Ed25519
của controller và đọc lease hiện tại trên PostgreSQL primary có quyền ghi.
Kế hoạch đã ký ràng buộc cluster và nút đã ghi danh, project và stack nguồn, owner
revision, các generation của ứng dụng, các container ID bất biến và thời điểm hết hạn. Worker
ghi nhớ epoch cao nhất đã được chấp nhận trong trạng thái bền vững của mình. Nó kiểm tra lại
thẩm quyền giữa các bước tắt ứng dụng, thu hồi hạ tầng và xóa container.
Việc mất lease có thể dẫn đến trạng thái dừng dở dang. Hãy kiểm tra kết quả trên từng nút và lấy kế hoạch
mới từ leader hiện tại trước khi tiếp tục. Công việc đã được tiếp nhận trước khi chuyển giao quyền vẫn có thể
hoàn tất. Một nút không thể liên lạc sẽ giữ trạng thái chưa được xác nhận.

Sử dụng `PostgresLeaseStore.withLease` cho các tác động nằm bên trong cùng một transaction PostgreSQL.
Giao thức bên nhận hỗ trợ `stack.stop` và `stack.resume-installed`.
Quá trình phục hồi ràng buộc lần dừng nút cuối cùng, các generation của ứng dụng, bản phát hành được giữ lại, cấu hình
khởi chạy và vị trí đặt (placement) vào một thao tác đã ký mới. Mỗi nút kiểm tra lease đang hoạt động
trước khi mở owner của mình và trước khi điều phối từng lần khởi chạy. Một lần khởi chạy đã được tiếp nhận
có thể hoàn tất xuyên qua quá trình chuyển giao quyền leader. Các lần khởi chạy sau đó yêu cầu thẩm quyền hiện hành.
Một kế hoạch phục hồi có cửa sổ tiếp nhận trong năm phút. Các lượt triển khai mới và việc cấp phát hạ tầng cần các adapter bên nhận
riêng biệt. Xem [Khôi phục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications). Chuyển đổi dự phòng có trạng thái (stateful failover)
còn cần thêm cơ chế fence được thực thi bởi dịch vụ dữ liệu. Xem [các cổng kiểm duyệt bàn giao](./release-readiness.md).

Controller giới hạn tính hợp lệ cục bộ tính từ **trước** thời điểm gửi yêu cầu đến cơ sở dữ liệu, sử dụng
thời gian đơn điệu (monotonic time) và bộ bảo vệ hết hạn theo đồng hồ thực (wall-clock) phòng trường hợp máy chủ bị tạm ngưng (đồng thời kiểm tra
`NodeLease.authorizeRenewal` trước khi gia hạn lease). Một phản hồi bị trễ
không thể bắt đầu một vòng đời đầy đủ mới. Lỗi cơ sở dữ liệu, mất quyền gia hạn hoặc xác nhận hết hạn
sẽ biến controller thành follower. Các yêu cầu đang chờ xử lý không thể khôi phục vai trò leader cho nó
sau khi tắt máy hoặc sau khi người vận hành yêu cầu từ nhiệm (`step-down`).

### Ghi danh controller hoặc worker {#enroll-a-controller-or-worker}

Áp dụng migration `016_cluster_lease` của Omnitron vào cơ sở dữ liệu thẩm quyền dùng chung.
Cấu hình môi trường dịch vụ daemon với `OMNITRON_CLUSTER_DATABASE_URL`.
Cấp cho các controller quyền `SELECT`, `INSERT` và `UPDATE` trên bảng `titan_database_leases`.
Các worker chỉ cần quyền `SELECT`. Các kết nối từ xa bắt buộc phải dùng `sslmode=verify-full`.
Sử dụng chính sách chuyển đổi dự phòng cơ sở dữ liệu giúp bảo toàn các lượt ghi lease đã được xác nhận.

Thiết lập các trường sau trong tệp riêng `$OMNITRON_HOME/config.json` của instance.
Dùng cùng một cluster ID cho tất cả các thành viên tham gia và một recipient ID duy nhất, ổn định cho mỗi
bản cài đặt. Ghim `nodeId` khớp với từng đích trong cấu trúc liên kết stack của nó. Địa chỉ của một nút
có thể thay đổi độc lập với danh tính đã tiếp nhận phân bổ.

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
heartbeat. Các controller cũng cần một danh tính fleet cục bộ để bầu chọn. Cơ chế ghi danh bền vững của worker
sẽ từ chối khi thiếu cấu hình hoặc khi phát hiện danh tính khác lúc khởi động lại.
Các đội nút dùng một controller thông thường có thể sử dụng chế độ tắt mặc định.

## Dịch vụ RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Phương thức | Quyền | Tác dụng |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin hoặc dịch vụ control-plane | Cơ chế điều phối, lý do thẩm quyền, epoch, leader quan sát được và độ mới của lease |
| `stepDown()` | administrator | Tự giáng cấp cục bộ, giải phóng epoch hiện tại và đợi một chu kỳ lease trước khi tham gia tranh cử lại |
| `isLeader()` | viewer/operator/admin hoặc dịch vụ control-plane | Cho biết controller này hiện có đang nắm giữ quyền cấp mới được xác nhận hay không |

```bash
omnitron cluster status
omnitron cluster step-down
```

Trạng thái bao gồm `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` và
các thao tác bên nhận được backend này hỗ trợ trong `fencedOperations`.
Sử dụng `omnitron --json cluster status` trong tự động hóa. `participant` phân biệt giữa
controller, worker đã ghi danh và daemon độc lập. Các worker báo cáo danh tính đã ghi danh
của mình. Một peer cũ không có dịch vụ chẩn đoán sẽ trả về trạng thái tham gia không xác định
và mã thoát CLI khác 0. Bước kiểm tra tiền điều kiện phục hồi (recovery preflight) kiểm tra riêng khả năng của process owner
và bằng chứng được giữ lại.
`term` là một chuỗi epoch thập phân, hoặc `null` khi chưa quan sát thấy thẩm quyền nào.
Một quan sát đã hết hạn sẽ không có `leaderId`. Trường `votedFor` trước đây đã bị loại bỏ.
CLI báo cáo cùng thông tin thẩm quyền và lý do được trả về cho phần chẩn đoán nút của Console.

Nếu không thể xác nhận việc giải phóng lease, thao tác step-down sẽ báo lỗi; controller
cục bộ vẫn bị giáng cấp và lease trong cơ sở dữ liệu sẽ hết hạn bình thường. Nó không bao giờ
khẳng định rằng một controller khác đã tiếp quản. Việc tắt tiến trình cũng
làm mất hiệu lực các kết quả giành quyền/gia hạn đang chờ xử lý trước khi giải phóng thẩm quyền.

### Ranh giới nâng cấp {#upgrade-boundary}

Hãy chuẩn bị phần mở rộng schema dạng bổ sung và giữ lại một artifact khôi phục (rollback) đã được xác minh
trước khi thay thế backend. Các tiến trình master/slave hiện có không cần bật điều phối
cluster. Không trộn lẫn các controller dùng cơ chế bầu chọn ngang hàng cũ và các controller dùng lease
trong cùng một control plane đang bật: hãy tắt cơ chế bầu chọn cũ trên tất cả các
thành viên tham gia trước khi tiếp nhận chế độ điều phối mới. Riêng thay đổi này
không tự động di chuyển các workload đang chạy hay chứng minh rằng quá trình chuyển đổi dự phòng có trạng thái là an toàn.

## Đồng bộ cấu hình — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon tạo một trình theo dõi mã băm cấu hình khi quá trình khởi động cluster thành công trên một controller.
Trình theo dõi này cung cấp các hàm hỗ trợ so sánh và đồng bộ hóa. Việc tự động phân phối
các tệp ecosystem giữa các controller không được tích hợp sẵn vào quá trình khởi động daemon. Hãy cấp phát
độc lập các khai báo đã được rà soát lên từng controller.

## Dịch vụ RPC `OmnitronFleet` — danh mục nút {#omnitronfleet-rpc-service--node-inventory}

Khác biệt với cluster. Fleet là bất kỳ tập hợp các nút nào đã đăng ký;
chúng không cần bầu chọn leader.

| Phương thức | Quyền | Tác dụng |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Tất cả các nút fleet đã đăng ký |
| `getNode({nodeId})` | viewer | Một nút theo id |
| `getSummary()` | viewer | Tổng hợp tình trạng sức khỏe, số lượng |
| `registerNode(registration)` | operator | Thêm một nút vào fleet |
| `removeNode({nodeId})` | operator | Gỡ bỏ |
| `setRole({nodeId, role})` | operator | Thăng cấp / giáng cấp |
| `drainNode({nodeId})` | operator | Đặt lệnh tạm giữ phân bổ endpoint (`{ success, drainRevision }`); các tiến trình đang chạy vẫn tiếp tục hoạt động |
| `resumeNode({nodeId, drainRevision})` | operator | Xóa lệnh tạm giữ phân bổ khi heartbeat của nút còn mới (`<= 30s`) và `drainRevision` khớp |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Xóa lệnh tạm giữ phân bổ trên một nút ngoại tuyến và đánh dấu nút đó là ngoại tuyến |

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

`FleetSummary` cũng báo cáo `drainingNodes` cùng với số lượng nút trực tuyến/ngoại tuyến. Thao tác drain đặt lệnh tạm giữ tiếp nhận lên chính xác endpoint đó (`host` không phân biệt chữ hoa/thường + `port`) để các phân bổ mới bỏ qua nút này trong khi các workload đang chạy vẫn hoạt động cho đến khi được di chuyển hoặc dừng một cách tường minh.

### Trạng thái hoạt động của fleet {#fleet-liveness}

Bộ lập lịch (scheduler) của master tự cập nhật hàng đã đăng ký của chính nó theo chu kỳ kiểm tra sức khỏe đã cấu hình. Tình trạng sức khỏe và khả năng kết nối từ xa đến từ các lượt kiểm tra đối với các nút đã đăng ký và các quan sát qua mesh đã được xác thực. Bên gọi không thể cập nhật trạng thái hoạt động của một nút bất kỳ chỉ bằng cách truyền ID của nút đó.

Ngưỡng phát hiện ngoại tuyến của fleet được điều khiển bởi
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(mặc định `90_000 ms`).

## `OmnitronNodes` — quản lý nút mở rộng {#omnitronnodes--extended-node-management}

Dịch vụ fleet nắm giữ sổ đăng ký trực tiếp (live registry); `OmnitronNodes` nắm giữ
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
- **Triển khai và ghi danh trên Linux (admin)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` cùng với các thao tác bàn giao,
  xem trước, chuyển tiếp và ghép cặp người dùng (tổng cộng 56 phương thức công khai).

### Thanh thời gian hoạt động (uptime bar) {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` trả về
dữ liệu sức khỏe lịch sử được chia nhóm theo từng phân đoạn thời gian. Ứng dụng web sử dụng
dữ liệu này cho các thanh mức độ sẵn sàng màu xanh lá/vàng/đỏ.

| Tham số | Mặc định (phương thức RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 phút mỗi phân đoạn) |

Mỗi phân đoạn báo cáo thời gian hoạt động của ping / omnitron dưới dạng tỷ lệ `0.0–1.0`.
(Worker giám sát sức khỏe của daemon giữ một cửa sổ lưu trữ dài hơn — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — nhưng các giá trị đó chi phối việc lưu trữ lượt kiểm tra, chứ không phải
cửa sổ mặc định của phương thức này.)

## Đồng bộ trạng thái — dịch vụ `OmnitronSync` {#state-sync--omnitronsync-service}

Cơ chế sao chép (replication) master-slave. Các slave thu thập cục bộ các metric, log, trace và sự kiện cảnh báo (alert event). Master kéo các batch qua kết nối Netron đã xác thực mỗi 15 giây, nạp (ingest) chúng, rồi xác nhận (acknowledge) các ID đã chấp nhận, trùng lặp hoặc bị loại bỏ tường minh. Các mục thất bại vẫn ở trạng thái chờ xử lý (pending).

| Phương thức | Tác dụng |
| ------ | ------ |
| `drainBuffer({limit?})` | Phía slave: kéo dữ liệu đang chờ xử lý mà không cần đợi đồng bộ định kỳ |
| `ackDrained({ids, receipt?})` | Giải phóng các ID một cách nguyên tử (atomic) và ghi nhận kết quả đã commit, đã loại bỏ hoặc chưa được xác minh |
| `getSyncStatus()` | Số byte/tuổi hàng đợi đo được, lịch sử biên nhận bền vững (durable receipt), tiến độ liên tục và các mất mát đã ghi nhận |

Đối với lịch sử được lưu giữ, hãy sử dụng `readUnverifiedMetrics` và `acknowledgeReconciliation` thông qua [đối soát trên controller](#reconcile-historical-metric-receipts). Các phương thức chỉ dành cho máy `issueAlertDrill` và `inspectAlertDrill` cung cấp phần phía worker cho [diễn tập gửi cảnh báo](./observability.md#alert-drill).

### Thông tin xác thực kết nối {#connection-credentials}

Đối với các node đã đăng ký, controller luôn mở một SSH tunnel qua Xec tới daemon và chỉ gửi bearer token tới trình lắng nghe loopback dạng số. Một cổng TCP công khai có thể truy cập được tự thân nó chỉ cho phép thực hiện kiểm tra sống (liveness probe). Trình quay số mesh (mesh dialer) tích hợp sẵn cấp phát một thông tin xác thực `service_role` có thời hạn 5 phút cho mỗi node. Nó gia hạn thông tin xác thực đó trên cùng một Netron peer trước khi hết hạn 30 giây, đồng thời gộp các lệnh gọi đồng thời và các lượt đọc heartbeat. SSH tunnel và các tác vụ đang chạy vẫn được giữ nguyên. Node tự kiểm tra độc lập danh tính đã ký và thời hạn của nó trên mỗi lần gọi.

Việc gia hạn thông tin xác thực có thời hạn tối đa 10 giây. Nếu thất bại, tác vụ đang chờ sẽ bị chặn không cho gửi đi và hệ thống sẽ kết nối lại với thông tin xác thực mới; quá trình này không phát lại (replay) một thao tác thay đổi trạng thái (mutation) của ứng dụng. Chữ ký bị từ chối sẽ xóa secret ký của node đã cache, trong khi timeout ở tầng truyền tải không quy kết rằng secret bị sai. Trạng thái mesh công khai `credentialExpiresAt`, `credentialRefreshedAt` và `lastCredentialError`, không kèm dữ liệu bí mật của thông tin xác thực. CLI và Console phân biệt rõ danh tính đã hết hạn với một kết nối đã xác thực hoạt động bình thường.

Hãy cập nhật master trước các node khi áp dụng thời hạn token theo từng lần gọi: các master cũ hơn không thể gia hạn danh tính của một peer đã được tiếp nhận. Một dialer tùy chỉnh có thể cung cấp `refreshCredential` và `expiresAt`; thông tin xác thực không thể gia hạn sẽ yêu cầu tạo kết nối mới sau khi hết hạn. Kết nối thuần không xác thực có thể thăm dò liveness nhưng không thể thực hiện sao chép.

Xác thực mesh yêu cầu daemon từ xa xác nhận một chủ thể (principal) `service_role` có thời hạn hữu hạn. Lệnh ping chứng minh khả năng kết nối tới được. Việc đọc phiên bản release để xét duyệt tiếp nhận (admission), thăm dò (poll) outbox và phát hành lệnh đều yêu cầu peer đã xác thực. Nhiều node ID đã đăng ký cùng trỏ tới một địa chỉ daemon sẽ khiến địa chỉ đó không khả dụng cho việc điều khiển cho đến khi thông tin đăng ký không còn nhập nhằng.

Triển khai stack sử dụng cùng host daemon, cổng và node ID tùy chọn đã đăng ký giống như mesh. Lỗi ở registry hoặc trust-store sẽ dừng quá trình triển khai trước khi gửi lệnh qua SSH.

Đối với SSH bootstrap, hãy đối chiếu dấu vân tay (fingerprint) của host quan sát được với một bản sao tin cậy độc lập trước khi phê duyệt. Tự động hóa sử dụng pin đã đăng ký khớp chính xác với host, cổng SSH và user. Nếu không có pin, Xec yêu cầu một mục khớp sẵn có trong tệp `known_hosts` của tài khoản controller. Một máy mới cần có quyết định tin cậy tường minh trước khi có thể nhận thông tin xác thực. [Kiểm tra và phê duyệt host key.](./terminal.md#verify-the-host-before-connecting)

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
- Các slave đệm (buffer) những danh mục dữ liệu được bật vào SQLite WAL cục bộ với `synchronous=FULL`. Ngân sách byte được cấu hình có thể đẩy bỏ (evict) các mục chưa gửi đi cũ nhất; những mất mát này đều được ghi nhận.
- Quá trình master kéo dữ liệu sẽ tiếp tục sau khi kết nối lại đã xác thực; các mục thất bại vẫn được giữ trong bộ đệm.
- Thử lại kết nối sử dụng thuật toán exponential backoff; các tiến trình ứng dụng tiếp tục chạy độc lập.
- Các batch có tính lũy đẳng (idempotent) — an toàn khi thử lại.
- Giải quyết xung đột: timestamp của master thắng đối với cấu hình; dữ liệu của slave chỉ ghi nối thêm (append-only).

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

Nếu master ngoại tuyến, các ứng dụng trên slave vẫn tiếp tục chạy độc lập. Cơ chế sao chép lưu giữ dữ liệu tối đa theo ngân sách bộ đệm đã cấu hình. Khi master hoạt động trở lại, dữ liệu đang chờ xử lý sẽ được xả dần ở các lượt quét tiếp theo; trạng thái cũng lưu giữ bằng chứng về bất kỳ mất mát nào.

### Đọc riêng biệt trạng thái kết nối, tồn đọng và bàn giao {#reading-connection-backlog-and-delivery-separately}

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

Một kênh RPC đã kết nối chỉ chứng minh khả năng liên lạc được, không chứng minh việc sao chép. Cần có trạng thái mới trước khi master báo cáo tiến độ. Hàng đợi trống là đã xả hết (drained); có xác nhận gần đây cùng hàng đợi mới là đang theo kịp (keeping up). Dữ liệu chờ xử lý đã cũ là đang đuổi kịp (catching up), và hàng đợi không có xác nhận gần đây là bị trễ (behind). Khoảng thời gian được đo trực tiếp trên node nguồn để độ lệch đồng hồ giữa các host không tạo ra độ trễ giả.

Các node mới báo cáo chính xác số byte payload UTF-8. `bufferSize` bao gồm các payload đang chờ xử lý; `retainedBufferSize` bao gồm cả các mục đã giải phóng đang chờ hết hạn lưu giữ. Cả hai đều không phải kích thước tệp trên hệ thống tệp của SQLite, các chỉ mục hay tệp WAL của nó. Một bản ghi đơn (singleton) được duy trì bởi các trigger giao dịch kết hợp tìm kiếm theo chỉ mục sẽ cung cấp trạng thái mà không cần quét toàn bộ hàng đợi trong mỗi lần thăm dò. Các schema cũ hơn sử dụng cơ chế dự phòng đo đạc trực tiếp.

Đối tượng `evidence` tùy chọn vẫn tồn tại qua quá trình thay thế daemon và chu kỳ lưu giữ thông thường:

| Trường | Ý nghĩa |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Phạm vi của lịch sử được ghi nhận; không suy diễn bất kỳ đảm bảo nào cho dữ liệu trước đó |
| `producedThrough` | Số thứ tự (sequence) cục bộ cao nhất được tạo trong bộ đệm này |
| `releasedThrough` | Số thứ tự liên tục không còn ở trạng thái chờ xử lý; có thể bao gồm các mục bị loại bỏ hoặc đẩy bỏ |
| `committedThrough` | Các biên nhận payload bền vững liên tục tính từ `firstTrackedId`; dừng lại tại mục đang chờ xử lý, chưa được xác minh hoặc bị mất |
| `committedRows` | Các mục đã được xác nhận bởi lần commit cơ sở dữ liệu ban đầu hoặc quá trình đối soát gắn với payload về sau |
| `discardedRows` | Các mục bị từ chối vĩnh viễn và được giải phóng sau khi ghi nhận sự từ chối |
| `unverifiedRows` | Các mục đã giải phóng nhưng không có bằng chứng payload bền vững |
| `evictedRows` | Các mục chưa gửi đi bị xóa do giới hạn bộ đệm cục bộ |
| `lastCommittedAt`, `lastLossAt` | Timestamp được lưu bền vững cho các lần commit đã xác nhận và mất mát đã biết |
| `reconciliation` | `verifiedRows`, `restoredRows`, `lastReconciledAt` về sau và phạm vi bằng chứng (`master` hoặc `source`) |

Giá trị `unverifiedRows` bằng 0 áp dụng cho epoch được ghi nhận này tính từ `firstTrackedId`. Các hàng được đệm cũ hơn có thể có `syncOutcome = NULL` vì bộ nhận của chúng có từ trước khi tính năng hạch toán biên nhận ra đời. Sự vắng mặt đó không khẳng định dữ liệu đã được lưu bền vững hay bị mất; chúng nằm ngoài ranh giới đối soát này và không bị âm thầm chứng nhận.

Các trường sequence này có kiểu chuỗi, giúp bảo toàn độ chính xác của số nguyên. Ranh giới nằm trước mục được theo dõi đầu tiên có nghĩa là chưa có biên nhận liên tục nào được chứng minh. Các bộ đếm áp dụng cho epoch theo dõi đã nêu. Các mất mát vẫn hiển thị ngay cả khi hàng đợi trở nên trống; việc khởi động lại hoặc lượt dọn dẹp theo thời hạn lưu giữ không được phép xóa chúng.

Master lưu bền vững kết quả của từng biên nhận trong cùng một transaction với dữ liệu của nó. Phản hồi bị mất và batch bị gửi lặp lại vẫn giữ nguyên kết quả đó: một mục đã bị loại bỏ trước đây không bao giờ biến thành bản sao đã commit. Nếu việc ghi nhận loại bỏ thất bại, nguồn sẽ giữ mục đó ở trạng thái chờ xử lý. Bắt đầu từ migration `015_persistent_metrics`, các metric được ghi thông qua adapter PostgreSQL của Titan ngay trong cùng transaction đó. Do đó, các biên nhận thành công chứng minh cả payload lẫn bản ghi sổ cái (ledger entry) của nó đều đã commit. Timestamp đo đạc gốc và node nguồn đã xác thực đều được bảo toàn.

Trên các slave daemon đã cập nhật, adapter SQLite của Titan ghi lịch sử biểu đồ và outbox sao chép trong cùng một transaction. Thao tác ghi outbox thất bại sẽ rollback cả hai; các lần thử lại với cùng sample ID sẽ không đưa thêm bản sao vào hàng đợi. Cơ chế này thay thế mốc watermark thăm dò vốn có thể bỏ sót các mẫu dữ liệu đến muộn. Chính sách lưu giữ biểu đồ không bao giờ xóa các mục outbox chưa được gửi đi.

Các `unverifiedRows` trong lịch sử không tự động được nâng cấp trạng thái khi nâng cấp hệ thống. Một đích đến lưu trên bộ nhớ (in-memory) cũ hơn có thể đã nhận giá trị mà không lưu bền vững các mẫu gốc của chúng. Các node cũ hơn có thể nhận các biên nhận bền vững mới ngay lập tức, nhưng cần bản cập nhật backend riêng để có được outbox cục bộ nguyên tử. Giới hạn bộ đệm và các bộ đếm mất mát đã biết vẫn tiếp tục được áp dụng; xem [chẩn đoán lưu trữ bền vững metric](./observability.md#metric-persistence-and-confirmation).

### Đối soát biên nhận metric lịch sử {#reconcile-historical-metric-receipts}

Sử dụng `omnitron --json node reconcile <node>` để kiểm tra các mục metric đã giải phóng nhưng vẫn đang được lưu giữ. Thêm `--restore` khi có chủ đích sửa chữa phần lịch sử đã xác định. Các trang được giới hạn theo số mục và số byte, cố định epoch/ranh giới của nguồn, và trả về một keyset cursor. Hoạt động thu thập và sao chép thông thường vẫn tiếp tục chạy độc lập.

Một mẫu chỉ khớp khi tên metric, ứng dụng, node nguồn, các nhãn (label), timestamp gốc và giá trị của nó đều khớp. Các biểu đồ đã lấy mẫu lại (resampled) không phải là mẫu nguồn chính xác. Việc tái sử dụng một danh tính với nội dung khác sẽ làm transaction thất bại. Lịch sử bị thiếu được khôi phục bằng chính danh tính mẫu ổn định và adapter PostgreSQL của Titan giống như luồng nạp dữ liệu thông thường. Việc khôi phục một điểm dữ liệu cũ không thay thế giá trị gauge mới nhất.

Nhật ký (journal) `sync_reconciliations` của master ghi nhận một bằng chứng `present` hoặc `restored` mới, mã băm payload, danh tính mẫu, epoch nguồn, kết quả sổ cái gốc, ID biên nhận và thời điểm xác minh. Các mẫu được khôi phục, bằng chứng và bộ đếm tổng hợp được commit cùng nhau. Khẳng định `sync_ingested` gốc được giữ nguyên: một lần sửa chữa ở thời điểm hiện tại không chứng minh rằng bộ nhận cũ đã commit dữ liệu tại thời điểm bàn giao ban đầu.

Trên phía nguồn, bằng chứng phải khớp với payload bất biến vẫn còn được lưu giữ và epoch tương ứng. Nhật ký của nó, việc giảm `unverifiedRows` và tăng `committedRows` được commit trong một transaction SQLite WAL/FULL duy nhất. Phản hồi xác nhận đặt chỗ trình ghi (writer) SQLite trước khi đọc snapshot của nguồn, nhờ đó luồng nạp dữ liệu trực tiếp chạy đồng thời không thể làm mất hiệu lực việc nâng cấp giao dịch từ đọc sang ghi bị trì hoãn. Giá trị `syncOutcome` và `syncedAt` gốc không thay đổi. Các trang bị lặp lại và phản hồi bị mất không thể đếm hoặc khôi phục một mục hai lần. Hãy thử lại cùng cursor đó sau khi gặp lỗi; không cần đặt lại hàng đợi hay khôi phục cơ sở dữ liệu. Các danh mục khác, payload đã bị dọn dẹp, mục bị từ chối, nội dung xung đột và epoch khác đều không thể được chứng nhận qua luồng phục hồi metric này.

Nhật ký tùy chọn này có lịch sử `sync_reconciliation_migrations` được kiểm tra checksum riêng, sử dụng trình chạy migration công khai của Omnitron thông qua Titan/Kysera. Nó thêm hai bảng và giữ nguyên registry cốt lõi. Một worker đã qua kiểm duyệt được xây dựng từ cùng mã nguồn có thể đối soát một node cũ hơn song song với daemon đang chạy của node đó, mà không làm thay đổi quyền sở hữu ứng dụng hay các service unit. Hãy ghim phiên bản và xác minh worker, sử dụng các dependency native hiện có của node, và kiểm tra việc mở lại cơ sở dữ liệu của nó bằng runtime cũ hơn trước. CLI thông thường sử dụng RPC và không bao giờ tự động cài đặt ngầm một worker.

Quá trình khôi phục tuân thủ `monitoring.metrics.historyMaxAge`; dữ liệu đã từng commit nhưng biến mất sau thời hạn lưu giữ sẽ không bị âm thầm dựng lại. Một bằng chứng ghi nhận một lần commit trong quá khứ, chứ không đảm bảo việc lưu giữ payload vô thời hạn hay tính sẵn sàng của bản sao/bản sao lưu. Các nhật ký bằng chứng lưu giữ mã băm và danh tính độc lập với chính sách lưu giữ biểu đồ và hàng đợi, mà không chứa toàn bộ payload. Khi vẫn còn bất kỳ khoảng trống lịch sử chưa được giải quyết hoặc mất mát đã ghi nhận nào, ranh giới liên tục sẽ mang tính thận trọng và có thể giữ nguyên ở mốc cũ. Nó chỉ tiến vượt qua vùng bất định đó khi mọi khoảng trống đã được xử lý xong và không còn mất mát đã biết nào. CLI và Console phân biệt rõ số lượng đã xác minh/đã khôi phục với lịch sử chưa được giải quyết; một nhật ký bằng chứng không đọc được vẫn là một lỗi chẩn đoán tường minh.

### Lịch sử trước biên nhận gửi {#history-before-delivery-receipts}

Dữ liệu trước `firstTrackedId` không có bằng chứng gửi bền vững gốc. Lệnh `node reconcile` thông thường chủ ý chỉ hoạt động trong ranh giới đã theo dõi. Một quy trình kiểm tra lịch sử lưu giữ riêng biệt có thể xác định những gì hiện đang tồn tại mà không viết lại các xác nhận gốc hay đẩy lùi ranh giới đó về sau.

Sử dụng thứ tự sau khi khôi phục lịch sử cũ:

1. Bảo toàn các bản chụp SQLite nhất quán trên các node nguồn trước khi cơ chế lưu giữ hàng đợi xóa thêm bằng chứng. Kiểm kê các bản chụp cũ hơn và bản sao lưu PostgreSQL; loại trừ các cơ sở dữ liệu kiểm thử xác thực và bản ghi smoke-test tổng hợp.
2. Xác minh các định danh nguồn chồng chéo dựa trên toàn bộ nội dung của chúng. Hợp nhất các bản chụp lặp lại theo chuỗi bộ đệm gốc hoặc UUID nhật ký. Ghi lại mã băm tệp nguồn, mốc thời gian chính xác, số lượng hàng và bất kỳ dải chuỗi nào bị thiếu.
3. Kiểm tra các trang giới hạn đối chiếu với đích đến. Một metric phải khớp với tên, giá trị, dấu thời gian và các nhãn đã chuẩn hóa gốc của nó. Một gauge được lấy mẫu lại không phải là phép đo gốc. Nhật ký SQLite cũ chỉ giữ độ chính xác mili-giây thay vì chuỗi micro-giây đã truyền: hãy so sánh ở độ chính xác được giữ lại, bao gồm tất cả các trường có cấu trúc và số lượng bản ghi bằng nhau.
4. Chỉ khôi phục các bản ghi đủ điều kiện bị thiếu. `reconcileHistoryPage` sử dụng bộ điều hợp giao dịch PostgreSQL của Titan; payload, bằng chứng trang và bộ đếm tiến trình được commit cùng nhau với các thiết lập PostgreSQL bền vững. Giữ cho kênh truyền tải đã xác thực, runtime native và ngân sách bộ nhớ/trang được khai báo rõ ràng trong worker bảo trì đã được rà soát. Daemon không bao giờ tự động cài đặt hoặc thực thi ngầm một worker như vậy.
5. Lặp lại quá trình so sánh nội dung chỉ đọc sau khi khôi phục. Bảo toàn các bản chụp và báo cáo kiểm tra, bao gồm mọi dải dữ liệu chưa được giải quyết hoặc giới hạn về độ chính xác.

Các tệp thô có thể cung cấp thêm các sự kiện không có trong các bản chụp cơ sở dữ liệu. Hãy bảo toàn các tệp gốc trên host của chúng, bao gồm một dải byte cố định đối với các tệp đang hoạt động. Chỉ nhập các bản ghi có dấu thời gian tuyệt đối đáng tin cậy và định danh sự kiện rõ ràng. Kiểm tra cả toàn bộ nội dung có cấu trúc lẫn thời gian và thông điệp của sự kiện hiện có trước khi chèn: sự không khớp về siêu dữ liệu là một trường hợp chưa được giải quyết rõ ràng, chứ không phải là sự cho phép thêm bản sao hoặc ghi đè hàng cũ. Giữ các dòng không có ngày tháng và các bản ghi nhiều dòng chưa hoàn chỉnh ở trạng thái lưu trữ; số dòng vật lý không phải là số lượng sự kiện bị mất.

Sự xung đột về thời gian/thông điệp chỉ có thể được giải quyết bằng các bằng chứng định danh bổ sung. Ví dụ, hai bản ghi vòng đời liền kề có thể mang các giá trị `workerId` khác nhau trong cùng một mili-giây. Hãy so sánh các dòng gốc, mã băm của chúng và tất cả các trường đã lưu trữ trước khi coi chúng là hai sự kiện riêng biệt. Chỉ riêng một giá trị siêu dữ liệu khác biệt không đủ để kết luận sự kiện đó bị thiếu hay chính sự kiện đó đã được biến đổi.

Ghi nhận một quá trình khôi phục đã được rà soát dưới dạng một `HistoryManifest` mới kèm theo `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (từ `historyGapDigest`), `evidenceDigest` và một `explanation` ngắn gọn. Tham chiếu phải khớp với một nguồn đã được xác minh trước đó trên cùng node và danh mục, với số lượng khoảng trống dương đã biết bằng với số lượng kỳ vọng của nguồn mới. Manifest gốc và các bằng chứng trang vẫn giữ nguyên không đổi. Số lượng không xác định, dấu vân tay bị thay đổi, các bản khôi phục cạnh tranh và các bản ghi hết hạn không thể đóng một khoảng trống. Chỉ giao dịch cuối cùng chứa đầy đủ mọi hàng kỳ vọng và chuỗi băm chính xác mới công bố bằng chứng khôi phục riêng biệt. Đây là các thao tác bảo trì đã được rà soát, không phải một RPC mới chấp nhận các cờ giải quyết tùy ý.

`sync_history_sources` lưu trữ các manifest bất biến và tiến trình; `sync_history_pages` lưu trữ các mã băm trang theo thứ tự và kết quả commit. Lịch sử migration có kiểm tổng riêng biệt của chúng sử dụng trình chạy Omnitron/Titan/Kysera. Các trang tạo thành một chuỗi băm mà mã băm tổng hợp cuối cùng và tổng số hàng của nó phải khớp với manifest nguồn. Phản hồi bị mất có thể phát lại cùng một trang; dữ liệu bị thay đổi, chuỗi bị đứt hoặc định danh xung đột sẽ làm giao dịch thất bại. Một lần nhập một phần vẫn giữ nguyên trạng thái một phần rõ ràng. Hoạt động thu nạp thông thường, các gauge trực tiếp, bộ đếm nguồn và quyền sở hữu ứng dụng không bị ảnh hưởng.

Kiểm tra phạm vi bao phủ bằng lệnh `omnitron node check <node>` hoặc mở rộng mục **History before receipts · coverage and gaps** trong phần chẩn đoán node của Console. Cả hai đều đọc cùng một `history` DTO: mốc thời gian nguồn, số hàng đã kiểm tra/kỳ vọng, số lượng hiện có/đã khôi phục, thời gian xác minh, độ chính xác dấu thời gian được giữ lại và các khoảng trống rõ ràng. Một khoảng trống đã được khôi phục sẽ hiển thị lời giải thích, thời gian xác minh và ID nguồn riêng biệt dưới mục `resolved`; các khoảng trống chưa được giải quyết vẫn tiếp tục hiển thị. Một dải nguồn đã xác minh không chứng nhận cho lịch sử trước đó. Số lượng hàng bị thiếu chưa xác định vẫn giữ nguyên là chưa xác định; một hàng đợi trống không thể biến con số đó thành bằng không.

Tuân thủ chính sách lưu giữ đã cấu hình trong quá trình sửa chữa. Việc khôi phục metric sẽ từ chối các điểm vượt quá giới hạn lịch sử của nó. Các nhật ký bị thiếu nằm ngoài giới hạn nhật ký đã chọn được đếm là `expiredRows` và vẫn nằm trong các bản lưu trữ nguồn được bảo toàn; chúng không bị chèn lại chỉ để rồi bị cắt tỉa lần nữa. Bằng chứng commit mô tả một lần kiểm tra tại một thời điểm cụ thể, chứ không phải là sự lưu giữ vĩnh viễn cho mọi payload. Các bản sao lưu cơ sở dữ liệu có thể chứng minh độc lập các UUID nhật ký hiện có và toàn bộ nội dung của chúng mà không tạo ra bản sao thứ hai trong bảng trực tiếp.

### Gói node native có thể tái tạo {#reproducible-native-node-bundles}

Chuẩn bị các bản cập nhật daemon native bên cạnh phiên bản đang chạy. Một gói bao gồm `package-lock.json` sẽ được cài đặt bằng `npm ci --omit=dev`; trình cài đặt từ chối mọi thay đổi đối với tệp lock đó trước khi phát hành thư mục ứng viên. Các gói cũ hơn không có tệp lock vẫn giữ nguyên đường dẫn cài đặt, nhưng các phiên bản phụ thuộc bắc cầu của chúng không được đóng băng. Hãy đính kèm và xác thực tệp lock khi chuẩn bị một đợt triển khai cụm máy chủ có thể lặp lại.

Việc cài đặt và kích hoạt là tách biệt. Quá trình cài đặt sẽ xác minh mã băm của tệp lưu trữ, cài đặt vào một thư mục anh em mới, thực thi CLI của nó và ghi lại cây phụ thuộc kết quả. Việc tái sử dụng phiên bản đó sẽ xác minh toàn bộ biên nhận cài đặt của nó. Quá trình này không sửa chữa tại chỗ bản phát hành đang chạy. Các phụ thuộc native phải được build và kiểm thử tương ứng với hệ điều hành, kiến trúc và runtime Node đích; một runtime đóng băng trên macOS không phải là một gói dành cho Linux.

Một daemon vẫn đang sở hữu các tiến trình ứng dụng cần được khởi động lại có kiểm soát để thực hiện cập nhật toàn bộ node. Trước tiên, hãy thu thập chính xác danh mục các ứng dụng đang chạy và đã dừng, chính sách khởi động dự án, phiên bản framework hiện tại, đơn vị dịch vụ, trạng thái riêng tư và hàng đợi sao chép. Mỗi ứng dụng phải khai báo liệu các phụ thuộc của nó có độc lập hay không hoặc cung cấp một hợp đồng liên kết framework có thể đảo ngược. Xác minh cả liên kết ứng viên lẫn việc khôi phục liên kết trước đó trên các bản sao cô lập trước khi bảo trì. Bảo toàn các bản phát hành ứng dụng, thông tin xác thực và dữ liệu trong quá trình khôi phục phiên bản cũ; không bao giờ khôi phục một cơ sở dữ liệu sao chép cũ đè lên các mục được thu thập sau bản sao lưu.

Trước khi kích hoạt, Omnitron đọc các khai báo khởi động trên đĩa của các ứng dụng trực tuyến trước đó bằng trình đọc cô lập của ứng viên, tệp thực thi Node đang phục vụ, các tham số preload, thư mục làm việc và môi trường riêng tư. Nếu việc đọc thất bại, quá trình chuyển đổi sẽ bị từ chối trước khi bất kỳ tiến trình nào bị dừng hoặc phụ thuộc nào bị liên kết lại; CLI và Console đều nhận được cùng một lỗi nâng cấp. Biến môi trường vẫn ở trên node và không được ghi vào danh mục kiểm kê hay biên nhận khôi phục. Các đường dẫn khởi động giống hệt nhau chỉ được kiểm tra một lần, các ứng dụng ngoại tuyến không được nhập, và các ứng dụng kiểu cũ vẫn được bao phủ bởi hợp đồng liên kết và trạng thái hoạt động của chúng. Quá trình đọc có tổng thời hạn là hai phút. Bước này xác thực trình nạp dựa trên các liên kết ứng dụng hiện tại; nó không thay thế cho việc kiểm thử các liên kết ứng viên trên các bản sao cô lập.

Việc đọc khai báo không nhập mọi mô-đun worker. Trước khi chuyển đổi một runtime ứng dụng cô lập hoặc được ghim cố định, hãy xác minh toàn bộ đồ thị phụ thuộc npm vật lý của nó cũng như mã băm của gói và các addon native. Một phụ thuộc được khai báo là `process`, `buffer` hoặc `events` là một gói npm mặc dù Node có mô-đun tích hợp sẵn trùng tên; một manifest thay thế bằng mô-đun tích hợp sẵn có thể vượt qua kiểm tra mã băm nhưng lại thất bại ở lệnh import chẳng hạn như `process/`. Hãy lưu giữ trình xác minh và bản chụp phụ thuộc của từng lượt đăng ký cùng với các tạo phẩm của nó, đồng thời từ chối các bản chụp không đầy đủ trước khi dừng các ứng dụng.

Cập nhật từng node một. Xác minh trạng thái hoạt động, xác thực RPC và tiến trình sao chép của mọi ứng dụng đã chạy trước đó trước khi chuyển sang node tiếp theo. Chỉ riêng một daemon đang chạy là chưa đủ để đạt yêu cầu kiểm tra này. [Quy trình bàn giao backend](./backend-handoff.md) chỉ khả dụng sau một quá trình chuyển đổi chủ sở hữu thường trú được chuẩn bị riêng; một bản nâng cấp gói thông thường không âm thầm thay đổi quyền sở hữu tiến trình hay tài khoản hệ thống.

### Nâng cấp cuốn chiếu và thay thế cơ sở dữ liệu {#rolling-upgrades-and-database-replacement}

Nâng cấp master và các node một cách độc lập. Các master mới đính kèm một biên nhận có phiên bản với `committedIds` và `discardedIds`; các node cũ bỏ qua trường bổ sung này. Các node mới vẫn chấp nhận các xác nhận kiểu cũ, ghi nhận chúng ở trạng thái chưa xác minh. Một worker chỉ đẩy dữ liệu tới một bộ thu tùy chỉnh cần hỗ trợ cơ chế kéo có xác thực trước khi nâng cấp controller của nó. Kiểm tra trạng thái mesh mới nhất và một biên nhận mới trước khi tiếp tục triển khai.

Các ID đang chờ xử lý hiện có vẫn giữ nguyên không đổi trong quá trình migration SQLite. Các mục mới được nối thêm sẽ sử dụng một epoch bộ đệm ngẫu nhiên bền vững và số thứ tự trên đường truyền. Do đó, một cơ sở dữ liệu cục bộ mới không thể xung đột với các ID của cơ sở dữ liệu trước đó trong sổ cái của master. Một biên nhận từ epoch khác sẽ bị từ chối. Khôi phục bản chụp cơ sở dữ liệu không tương đương với việc tạo cơ sở dữ liệu mới: hãy khôi phục toàn bộ trạng thái của nó cùng nhau và phối hợp phát lại với master. Không sao chép các bảng hoặc đặt lại chuỗi thủ công.

Bằng chứng SQLite sử dụng trình chạy migration công khai của Omnitron, được hỗ trợ bởi Titan và Kysera. Các thay đổi lược đồ và lịch sử migration được commit cùng nhau. Quá trình migration mang tính bổ sung và không có cơ chế khôi phục tự động mang tính phá hủy. Các master cũ hơn có thể xác nhận các lô dữ liệu của node mới, nhưng biên nhận của chúng vẫn ở trạng thái chưa xác minh. Sau khi một node bắt đầu phát ra các ID kèm theo epoch, việc hạ cấp tệp nhị phân của nó đòi hỏi một kế hoạch tương thích rõ ràng: một trình tạo cũ hơn sẽ quay lại sử dụng ID dạng số và có thể gửi lại một mục đang chờ xử lý dưới một khóa sổ cái khác. Các kiểm tra tính tương thích backend bao gồm cả sổ đăng ký migration của master và của node cục bộ. Migration `014_replication_receipts` của master đánh dấu các kết quả lịch sử là chưa xác minh vì không thể suy luận đáng tin cậy các lần loại bỏ trước đó. Sổ cái khử trùng lặp có một cửa sổ lưu giữ; nó không phải là một kho lưu trữ chính xác một lần không giới hạn.

## Triển khai bản cập nhật hệ thống Linux {#linux-system-delivery}

Một máy chủ Linux đã đăng ký có thể nhận một operator đủ điều kiện và một kế hoạch máy chủ
trong khi các dịch vụ hiện tại của nó vẫn tiếp tục chạy. Hãy coi việc phân phối và kích hoạt
là các bước phê duyệt tách biệt. Sử dụng tài khoản quản trị viên và lưu giữ các ID hộp thư đến,
mã băm manifest và kết quả đánh giá gốc cho từng máy chủ.

| Giai đoạn | Lệnh | Bằng chứng cần lưu giữ |
| --- | --- | --- |
| Xác định máy chủ | `omnitron fleet rollout delivery-recipient <node>` | Thông tin đăng ký quản trị đã ghim. Lệnh này đọc bản ghi của controller mà không cần liên hệ với node. |
| Tiếp nhận tệp lưu trữ receiver | `omnitron fleet rollout import-receiver-catalog <directory>` | Kết quả kiểm tra danh mục cục bộ của tệp lưu trữ gốc và bằng chứng thẩm định độc lập. |
| Liên kết receiver | `omnitron fleet rollout import-receiver <binding>` | ID hộp thư đến cục bộ và manifest cho bên nhận đã chọn. |
| Cài đặt receiver | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` trả về một mã băm. `install` và `inspect` yêu cầu mã băm đó cùng manifest gốc. Hạn mức dung lượng trước khi truyền và sau khi giải nén sẽ dự phòng `runtimeReserveBytes` (1/64 dung lượng, 1–8 GiB) cộng với tệp lưu trữ, trình xác minh, mã nguồn, bản sao và phần làm tròn trên `/root` và `/root/.omnitron-maintenance/runtime/releases`. Các trường hợp từ chối do thiếu dung lượng dự phòng trước khi sao chép được xác nhận sẽ ghi nhận `runtime-copy-refused` (`copy-refused.json`, nhật ký kiểm tra `refused-before-copy`); một vị trí trống không rõ kết quả sẽ ghi nhận `passive-receiver-vacancy` (`replayAuthorized: false`). Sử dụng `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` cùng một trình kiểm tra độc lập đã cài đặt để hoàn tất một passive receiver chưa được xử lý xong mà không cần chạy lại quá trình cài đặt ban đầu. Quá trình cài đặt giữ nguyên lựa chọn runtime hiện tại. |
| Nhập operator hoặc kế hoạch | `omnitron fleet rollout delivery-import <binding>` | Một hộp thư đến cục bộ và manifest riêng biệt cho mỗi lần phân phối. |
| Phân phối các đầu vào | `omnitron fleet rollout delivery <operation> <inboxId>` | Giữ lại mã băm bên nhận từ `review`. Sử dụng mã này cho `operator` hoặc `plan`, cũng như cho các lệnh `inbox-status` hoặc `inspect` sau đó. Quá trình dàn dựng danh mục nhân (`stageCatalogRuntime`) tái sử dụng `runtime.tgz` được giữ lại của một passive receiver đã xác minh qua stdin mà không cần tải lại các byte giống hệt nhau. |
| Kiểm tra quá trình chuyển đổi | `omnitron fleet rollout system-transition prepare <inboxId>` | Sử dụng hộp thư đến **plan**, manifest của nó, kết quả đánh giá bên nhận và phiên bản lựa chọn native. Kiểm tra các stack cùng số lượng ứng dụng và container trả về trước khi phê duyệt. |
| Quan sát hoặc niêm phong chuyển đổi trực tiếp | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` | `system-preview` xác thực các bản xem trước runtime được giữ lại và cấu hình khởi động khôi phục đã lưu (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` hiển thị một chẩn đoán giới hạn `refusal-<hostReview>-<uuid>.json` khi thất bại mà không lặp lại bước prepare; `observe-external --review <sha256>` đối soát một cài đặt trực tiếp đã hoàn tất độc lập trên kế hoạch schema-5 chưa thực hiện bằng mã băm biên nhận `runtime update status --journal` được máy chủ chấp nhận; `system-seal` (hoặc `xec update seal-deploy`) niêm phong một bước chuẩn bị trực tiếp chưa được xác nhận thông qua một operator độc lập đã xác minh mà không bắt đầu thay thế. |
| Cặp trình quản lý người dùng Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Đăng ký chỉ đọc (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), đặt tệp lưu trữ operator trình quản lý người dùng đủ điều kiện (`xec host-operator --user-pair`), quan sát và phân phối kế hoạch `userDeploymentPolicy` schema-1, và thực thi hoặc quan sát lệnh cặp người dùng thường trú đã được phê duyệt (`xec update deploy <policy>` với `kind: 'user'`). |

Đây là tên các lệnh. Sử dụng `--help` của CLI đã ghim để xem các tham số đầu vào bắt buộc.
Chỉ thao tác `apply` của quá trình chuyển đổi mới có thể yêu cầu thực hiện chuyển đổi đã kiểm tra.
Cả `apply` và `recover` đều yêu cầu mã băm chuẩn bị gốc trong `--review`, bên cạnh mã băm
bên nhận trong `--recipient-review`.

Để thay thế nguội trực tiếp không cần giám sát từ A→C cho cả ba vai trò trên Linux systemd
(bao gồm systemd 249, sử dụng các đối số `systemd-run` nguyên văn), hãy dùng
`xec update deploy <policy>` hoặc `xec update host-auto <policy>` khi ứng viên C
quảng bá `directPairRestartProtocol: 1` (được thẩm định trên Node `22.23.4` hoặc `24.10.0`
với hai biên nhận build native liên tiếp `[A, C]`, diễn tập khôi phục tự động sau 3 lần
kiểm tra không đạt trạng thái khỏe mạnh trong ít nhất 30 giây). `xec update deploy` lưu bền vững
`acceptedUnits` (dấu vân tay SHA-256 của các unit owner/guardian) vào `operation.json`
cho lần đăng ký chính sách tiếp theo, hỗ trợ `releaseTrees` trong chính sách để xác minh
các di chuyển cây ứng dụng đã phê duyệt trước khi dàn dựng, tại thời điểm nghiệm thu và khi
khôi phục, đồng thời chỉ dọn dẹp các tệp `runtime.tgz` trùng lặp đã xác minh trong hộp thư đến
sau khi nghiệm thu bền vững (trong khi các bản cài đặt receiver kế nhiệm thông thường với
`receiverRetentionProtocol: 1` chỉ loại bỏ các bản sao `source/` và `runtime.tgz` trùng lặp
từ lần tải lên trước đó theo lease khi vẫn còn đủ ngân sách RPC, không bao giờ thực hiện trên `inspect`).
Trước khi truyền các tạo tác lớn, hãy kiểm tra dung lượng đĩa máy chủ đã cấp phát bằng
`pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(tạo một Pipeline chỉ đọc để kiểm tra ghim SSH trước khi chạy GNU `du` có giới hạn ở mức ưu tiên nhàn rỗi).
Đối với các máy chủ trình quản lý người dùng Linux (`kind: 'user'`), kiểm tra máy chủ đã đăng ký
ở chế độ chỉ đọc bằng `omnitron --json fleet rollout user-enrollment <file>`, đăng ký tệp lưu trữ
operator đã xác minh tại `$OMNITRON_HOME/user-pair-operators/<review>` bằng
`xec host-operator <commit> ... --user-pair`, và chạy `xec update deploy <policy>` để dàn dựng
backend một lần đánh giá, giữ/xác minh/nhả gateway đã ghim theo bản phát hành/bên nhận
(`omnitron stack maintenance --user-hold <hex>`), bàn giao cặp người dùng thường trú
(`verifyManagedBoot`), và loại bỏ sau nghiệm thu tối đa một bản sao `.install-<token>` chưa xuất bản
của trình cài đặt đã ngừng hoạt động trước đó. Sử dụng
`xec update fetch <commit> ... --baseline-catalog <file>` để tách biệt quá trình tải xuống tệp lưu trữ
khỏi khóa trình đọc dựa trên một `NATIVE.json` đã kiểm tra,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`
để niêm phong bước chuẩn bị trực tiếp chưa xác nhận mà không chạy lại nó,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`
để loại bỏ mục `pending: 'prepare'` cũ trong nhật ký cục bộ sau một cài đặt trực tiếp đã nghiệm thu
hoặc di chuyển lịch sử đã xác minh (không bao giờ thực hiện với một lệnh apply chưa chắc chắn),
và `xec host-client` để tạo trình khởi chạy `0700` hạ quyền root qua `runuser` cho CLI đã chọn
của tài khoản dịch vụ.

**Nếu bị mất phản hồi**, hãy giữ nguyên hộp thư đến đó. Đối với cài đặt receiver, sử dụng
`receiver inspect`. Đối với phân phối thụ động, so sánh `delivery inbox-status`
với `delivery inspect`. Đối với quá trình chuyển đổi, kiểm tra `system-transition status` /
`observe` cùng các biên nhận thực thể và operator gốc trước khi cân nhắc khôi phục.
Việc gửi thêm một yêu cầu apply khác có thể làm gián đoạn quá trình chuyển đổi đang diễn ra.

### Nơi máy chủ tiếp quản {#linux-host-operations}

Trên bên nhận, `omnitron service system-delivery` kiểm tra endpoint, tài khoản và thực thể
vật lý đã đăng ký trước khi nhận tệp; `omnitron service receiver-completion` và
`omnitron service receiver-retention` xử lý việc hoàn tất passive receiver và dọn dẹp lần
tải lên trước; `omnitron service system-preview` đọc cả các bản xem trước runtime được giữ lại
lẫn các kiểm tra khởi động khôi phục đã lưu dưới tài khoản dịch vụ; và
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`) giám sát quá trình chuyển đổi cặp systemd đã kiểm tra (với lệnh ẩn
`omnitron service system-seal` dùng để niêm phong các bước chuẩn bị trực tiếp chưa xác nhận).
Đối với các máy chủ trình quản lý người dùng Linux, `omnitron service user-enrollment` (chỉ đọc),
`omnitron service user-operator`, `user-pair-prepare`, `user-pair-import`,
`user-pair` (`execute`, `observe`) và worker ẩn
`omnitron service user-pair-maintenance` đảm nhận việc đăng ký chỉ đọc,
đặt operator theo lease, liên kết kế hoạch, giữ gateway và thực thi một lần.
Quá trình đối soát phía máy chủ có thể kiểm tra một thao tác bị gián đoạn.
Khởi động tiến tới sau khi thay thế bên ngoài yêu cầu một mã băm `review-forward` riêng biệt.
`omnitron service system-transition-worker` là một worker ẩn được khởi chạy bởi cơ chế
chuyển đổi. Không gọi lệnh này theo cách thủ công.

Xem [hướng dẫn nâng cấp máy chủ 0.4.48](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md),
[hướng dẫn hoàn tất receiver](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/receiver-completion.md),
[hướng dẫn triển khai](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/DEPLOYMENT.md) và
[hướng dẫn dung lượng cluster](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/CLUSTER-CAPACITY.md)
để biết thông tin về đầu vào thẩm định, điều kiện tiếp nhận, chính sách dung lượng replica và quy trình khôi phục.

### Dung lượng cluster và tiếp nhận cuốn chiếu {#cluster-capacity-and-rolling-admission}

Khai báo tùy chọn `capacity` (`StackCapacity`) trên một stack trong `omnitron.config.ts` để
tính toán số replica bắt buộc (`serving + reserveNodes` dựa trên lượng kết nối đỉnh, số yêu cầu
mỗi giây ở mức đỉnh và khoảng dự phòng) cùng chi phí máy chủ tối thiểu tùy chọn. Các đợt triển khai
cluster cuốn chiếu sẽ tự động tạm dừng nếu số máy chủ sẵn sàng khác còn lại ít hơn `required - 1`
(với dữ liệu quan sát `<= 30s`), ưu tiên migration owner rồi đến các slot trống hoặc đã dừng
được xác nhận, và ghim việc cấp phát cơ sở dữ liệu Redis trên toàn stack trước khi lựa chọn
theo từng node. Kiểm tra và dàn dựng các bổ sung bằng
`omnitron topology capacity <project> <stack> [--draft]`.

## Mô hình đa vùng {#multi-region-patterns}

Sử dụng một cluster ID và cơ sở dữ liệu thẩm quyền riêng biệt cho mỗi vùng độc lập.
Một control plane duy nhất xuyên vùng đòi hỏi mọi thành phần tham gia phải kết nối tới
cùng một primary có thể ghi trong phạm vi ngân sách lease của mình. Các node được quản trị
độc lập có thể sử dụng danh mục fleet và sao chép dữ liệu mà không cần tham gia vào một cluster.

## Mất kết nối và chuyển đổi dự phòng cơ sở dữ liệu {#connectivity-loss-and-database-failover}

Một controller bị phân tách mạng sẽ mất quyền hạn khả dụng khi gia hạn thất bại hoặc hết thời hạn
cục bộ. Một worker không thể đọc từ primary có thẩm quyền sẽ từ chối hiệu lực dừng mới. Một bản
dự phòng chỉ đọc không thể ủy quyền lệnh dừng. Sau khi khôi phục cơ sở dữ liệu, hãy so sánh
lịch sử lease đã khôi phục với các epoch được bên nhận chấp nhận. Một epoch cũ hơn hoặc một
incarnation xung đột tại cùng epoch đòi hỏi phải đối soát. Giữ nguyên các application owner
hiện có và kiểm tra biên nhận của node trước khi thử lại một thao tác dang dở.

## Vận hành {#operations}

| Mục tiêu | Lệnh |
| ---- | ------- |
| Kiểm tra trạng thái cluster | `omnitron cluster status` |
| Nhường quyền lãnh đạo hiện tại (quản trị viên) | `omnitron cluster step-down` |
| Đăng ký một node | `omnitron node add --name N --host H ...` |
| Kiểm tra tất cả các node | `omnitron node check` |
| Liệt kê thành viên fleet & các trạng thái giữ | `omnitron fleet list` |
| Đặt giữ vị trí triển khai (rút tải) | `omnitron fleet drain <member-id> [--apply]` |
| Khôi phục thành viên đã rút tải | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Giải phóng thành viên ngoại tuyến đã rút tải (quản trị viên) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Kết nối theo từng node | `omnitron node check <id>` |
| Diễn tập gửi cảnh báo | `omnitron node alert-drill <node> [--reconnect]` |
| Đối soát số liệu worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Trạng thái fleet | `omnitron fleet status` |
| Sức khỏe fleet | `omnitron fleet health` |
| Số liệu fleet | `omnitron fleet metrics` |

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Coi một leader đã quan sát được là quyền ủy thác cho một tác động sau đó.** Hãy yêu cầu
  một epoch hiện hành tại giao dịch cơ sở dữ liệu hoặc phía nhận ở xa.
- **Sử dụng các cơ sở dữ liệu độc lập cho các controller trong cùng một namespace điều phối.** Tất cả
  các bên tranh quyền phải dùng chung một thực thể có quyền ghi duy nhất mà quá trình khôi phục vẫn bảo toàn được các epoch.
- **Trộn lẫn cơ chế bỏ phiếu ngang hàng (peer voting) cũ với lease trên PostgreSQL.** Chuyển đổi tất cả
  các thành viên đang bật theo một kế hoạch đã được rà soát trước khi tiếp nhận các tác vụ điều phối.
- **Xóa các hàng lease đã hết hạn.** Việc này sẽ đặt lại các fencing epoch; hãy giải phóng quyền sở hữu
  mà không xóa lịch sử của nó.
- **Chờ pool/lock không giới hạn thời gian.** Cấu hình hạn chót (deadline) hữu hạn cho việc lấy kết nối từ pool;
  bản thân các thao tác lease đã giới hạn thời gian chờ câu lệnh SQL và lock.
- **Coi `OmnitronSync` như RPC độ trễ thấp.** Đây là cơ chế sao chép theo lô (batch replication)
  với nhịp kéo (pull) từ master danh định là 15 giây. Đối với việc điều phối liên daemon theo thời gian thực,
  hãy dùng RPC trực tiếp tới dịch vụ tương ứng.
- **Chỉnh sửa `data/daemon-state.db` trên slave và kỳ vọng nó sẽ lan truyền.**
  Các slave nằm ở phía hạ nguồn so với cấu hình của master. Mọi chỉnh sửa sẽ bị ghi đè trong
  lần đồng bộ tiếp theo.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md#cluster-subsystem) — vị trí của
  hệ thống con cluster
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — các trường cấu hình cluster
