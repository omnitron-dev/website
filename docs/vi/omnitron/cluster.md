---
sidebar_position: 9
id: "vi/omnitron/cluster"
slug: "/vi/docs/omnitron/cluster"
title: "Cụm (Cluster) + Đội node (Fleet)"
description: "Omnitron đa node — bầu chọn leader, sao lưu trạng thái và vận hành đội node (fleet)."
locale: "vi"
canonicalId: "omnitron/cluster"
canonicalSha256: "c206b30444f4423f"
---

# Cụm (Cluster) + Đội node (Fleet) {#cluster-fleet}

Khi bạn chạy Omnitron trên nhiều hơn một node, hai hệ thống con sẽ điều phối chúng: **cluster** (bầu chọn leader, đảm bảo tính nhất quán của control-plane) và **fleet** (kiểm kê danh sách node, truy vấn liên node).

Trang này đề cập đến cả hai hệ thống con này. Người vận hành trên một node đơn lẻ có thể bỏ qua — không hệ thống nào trong số này chạy nếu không bật `cluster.enabled: true` hoặc chưa đăng ký các node fleet.

Đã được kiểm chứng đối chiếu với `apps/omnitron/src/cluster/` và
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Để có phần giới thiệu trực quan về owner, guardian, cấu trúc liên kết (topology) của node và thuật ngữ của Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Hai vai trò, hai lớp {#two-roles-two-layers}

| Lớp | Khái niệm | Service id |
| --- | --------- | ---------- |
| Cluster | Leader / follower trong một nhóm nhỏ các daemon | `OmnitronCluster` |
| Fleet | Danh mục node, các thao tác fleet liên node | `OmnitronFleet`, `OmnitronNodes` |
| Đồng bộ trạng thái | Sao lưu theo lô từ daemon sang daemon | `OmnitronSync` |

Một daemon ở chế độ `role: master` đóng vai trò control plane. Một daemon ở chế độ `role: slave` chạy độc lập và đồng bộ ngược về master thông qua `OmnitronSync`. Cơ chế điều phối cluster tùy chọn quan sát thực thể đang nắm giữ lease cơ sở dữ liệu hiện tại thông qua `OmnitronCluster`; cơ chế này không tự động chuyển giao quyền sở hữu ứng dụng.

## Khi nào dùng thành phần nào {#when-to-use-what}

| Mô hình triển khai | Thành phần sử dụng |
| ------------------ | ------------------ |
| Một máy đơn, không cần HA | Không dùng cái nào — mặc định `role: master`, không có cluster |
| Nhiều máy, không có khái niệm leader (mỗi daemon độc lập) | Fleet — đăng ký các node, truy vấn trên toàn bộ chúng |
| Nhiều controller cần quan sát quyền hạn dùng chung | Điều phối lease PostgreSQL tùy chọn; các tác động bên ngoài vẫn yêu cầu cơ chế fencing ở phía bên nhận |
| Đa vùng (multi-region) với các edge độc lập đồng bộ về một master trung tâm | Fleet + mẫu vai trò master-slave (không cần cluster) |

## Điều phối lấy PostgreSQL làm nguồn thẩm quyền {#postgresql-authoritative-coordination}

`LeaderElection` hiện sử dụng provider tùy chọn `@omnitron-dev/titan-database/coordination`. Một hàng trong `titan_database_leases` ghi lại danh tính controller, một incarnation mới cho mỗi vòng đời tiến trình, một epoch dạng số thập phân bền vững và thời điểm hết hạn được đo bởi PostgreSQL. Migration `016_cluster_lease` tạo bảng này thông qua migration facade của Omnitron. Provider không tự tạo bảng trong quá trình khởi động.

Cơ chế này thay thế cho cách triển khai bầu chọn ngang hàng (peer-election) trước đây. `requestVote` và `leaderHeartbeat` không còn là các phương thức RPC nữa. Một caller từ xa không thể tự tuyên bố mình là leader, thay đổi term hay ngăn chặn việc bầu chọn. Tất cả các phương thức RPC cluster còn lại đều yêu cầu quyền hạn đã được xác thực.

Việc giành quyền (acquisition) và gia hạn (renewal) được commit đồng bộ. Các ứng viên (contender) tuần tự hóa thông qua cùng một hàng trong cơ sở dữ liệu; việc giải phóng lease giữ nguyên epoch thay vì xóa nó đi. Một chủ sở hữu mới sẽ nhận được một epoch cao hơn. Một quyền cấp (grant) đã hết hạn không thể được gia hạn, và một chủ sở hữu cũ không thể giải phóng lease của người kế nhiệm. Chuỗi số thập phân bảo toàn giá trị epoch vượt quá giới hạn số nguyên an toàn của JavaScript.

PostgreSQL cung cấp [chèn dữ liệu có nhận biết xung đột](https://www.postgresql.org/docs/current/sql-insert.html),
[khóa hàng](https://www.postgresql.org/docs/current/explicit-locking.html) và
[đồng hồ của cơ sở dữ liệu](https://www.postgresql.org/docs/current/functions-datetime.html).
Tất cả các ứng viên phải sử dụng cùng một cơ sở dữ liệu có quyền ghi. Chính sách khôi phục/chuyển đổi dự phòng (recovery/failover) của cơ sở dữ liệu phải bảo toàn các epoch đã commit. Đây là cơ chế điều phối dựa trên cơ sở dữ liệu, không phải một Raft quorum độc lập hay một nhật ký lệnh Omnitron được sao lưu.

### Thẩm quyền và cơ chế fencing tác động {#authority-and-effect-fencing}

Một worker chỉ chấp nhận dừng một stack được quản lý sau khi xác minh chữ ký Ed25519 của controller và đọc lease hiện tại trên PostgreSQL primary có quyền ghi. Kế hoạch đã ký ràng buộc cluster và node đã ghi danh, project và stack nguồn, phiên bản (revision) của owner, các thế hệ (generation) ứng dụng, ID container bất biến và thời điểm hết hạn. Worker ghi nhớ epoch cao nhất đã được chấp nhận vào trạng thái bền vững của nó. Nó kiểm tra lại thẩm quyền giữa các bước tắt ứng dụng, thu hồi hạ tầng và xóa container. Một lease bị mất có thể để lại trạng thái dừng một phần. Hãy kiểm tra kết quả trên từng node và lấy một kế hoạch mới từ leader hiện tại trước khi tiếp tục. Các công việc đã được chấp nhận trước khi chuyển giao vẫn có thể hoàn tất. Một node không thể liên lạc sẽ vẫn ở trạng thái chưa được xác nhận.

Sử dụng `PostgresLeaseStore.withLease` cho các tác động nằm trong cùng một transaction PostgreSQL. Giao thức bên nhận hỗ trợ `stack.stop` và `stack.resume-installed`. Quá trình khôi phục ràng buộc lần dừng node gần nhất, các thế hệ ứng dụng, bản phát hành được giữ lại, cấu hình khởi chạy và vị trí bố trí (placement) vào một thao tác đã ký mới. Mỗi node kiểm tra lease đang hoạt động trước khi mở owner của nó và trước khi điều phối mỗi lần khởi chạy. Một lần khởi chạy đã được chấp nhận có thể hoàn tất xuyên qua quá trình chuyển giao quyền lãnh đạo. Các lần khởi chạy sau đó yêu cầu thẩm quyền hiện tại. Một kế hoạch khôi phục có cửa sổ tiếp nhận (admission window) là năm phút. Các triển khai mới và việc cấp phát hạ tầng cần các adapter bên nhận riêng biệt. Xem [Khôi phục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications). Chuyển đổi dự phòng có trạng thái (stateful failover) ngoài ra còn cần cơ chế fence được thực thi bởi dịch vụ dữ liệu. Xem [các cổng phát hành](./release-readiness.md).

Controller giới hạn tính hợp lệ cục bộ (local freshness) từ thời điểm **trước** yêu cầu cơ sở dữ liệu của nó, sử dụng thời gian đơn điệu (monotonic time) và cơ chế bảo vệ hết hạn theo đồng hồ hệ thống (wall-clock) để đề phòng trường hợp host bị tạm dừng (và kiểm tra `NodeLease.authorizeRenewal` trước khi kéo dài lease). Một phản hồi bị trễ không thể bắt đầu một vòng đời mới đầy đủ. Lỗi cơ sở dữ liệu, mất gia hạn hoặc hết hạn xác nhận sẽ biến controller thành follower. Các yêu cầu đang chờ xử lý không thể khôi phục lại vai trò cho nó sau khi tắt hoặc sau khi người vận hành yêu cầu nhường quyền (step-down).

### Ghi danh controller hoặc worker {#enroll-a-controller-or-worker}

Áp dụng migration `016_cluster_lease` của Omnitron vào cơ sở dữ liệu thẩm quyền dùng chung.
Cấu hình môi trường dịch vụ daemon với `OMNITRON_CLUSTER_DATABASE_URL`.
Cấp cho các controller quyền `SELECT`, `INSERT` và `UPDATE` trên `titan_database_leases`.
Các worker chỉ cần quyền `SELECT`. Các kết nối từ xa yêu cầu `sslmode=verify-full`.
Sử dụng chính sách chuyển đổi dự phòng cơ sở dữ liệu có khả năng bảo toàn các lượt ghi lease đã được xác nhận.

Thiết lập các trường sau trong tệp `$OMNITRON_HOME/config.json` riêng của từng instance.
Sử dụng cùng một cluster ID cho tất cả các thành viên tham gia và một recipient ID duy nhất, ổn định cho mỗi bản cài đặt. Ghim `nodeId` tương ứng của từng đích trong cấu trúc liên kết (topology) stack của nó. Địa chỉ của một node có thể thay đổi độc lập với danh tính đã chấp nhận cấp phát.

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

Hai trường thời gian là tùy chọn. Mỗi lease phải bao phủ ít nhất ba khoảng nhịp tim (heartbeat interval). Các controller cũng cần một danh tính fleet cục bộ để phục vụ bầu chọn. Quá trình ghi danh bền vững của một worker sẽ từ chối nếu thiếu cấu hình hoặc có danh tính khác khi khởi động lại. Các fleet chỉ có một controller thông thường có thể dùng chế độ tắt mặc định.

## Dịch vụ RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Phương thức | Quyền hạn | Tác động |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin hoặc dịch vụ control-plane | Cơ chế điều phối, lý do thẩm quyền, epoch, leader được quan sát và độ mới của lease |
| `stepDown()` | administrator | Hạ cấp cục bộ, giải phóng epoch này và đợi một khoảng thời gian lease trước khi cạnh tranh lại |
| `isLeader()` | viewer/operator/admin hoặc dịch vụ control-plane | Liệu controller này hiện có đang nắm giữ quyền cấp (grant) còn hiệu lực đã được xác nhận hay không |

```bash
omnitron cluster status
omnitron cluster step-down
```

Trạng thái bao gồm `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` và
các thao tác bên nhận được backend này hỗ trợ trong `fencedOperations`.
Dùng `omnitron --json cluster status` trong tự động hóa. `participant` phân biệt giữa controller, worker đã ghi danh và daemon độc lập. Các worker báo cáo danh tính đã ghi danh của chúng. Một peer cũ không có dịch vụ chẩn đoán sẽ trả về trạng thái tham gia không xác định và mã thoát CLI khác 0. Bước kiểm tra trước khi khôi phục kiểm tra riêng quyền hạn của chủ sở hữu tiến trình và các bằng chứng được giữ lại.
`term` là một chuỗi epoch dạng thập phân, hoặc `null` nếu chưa quan sát thấy thẩm quyền nào.
Một quan sát đã hết hạn không có `leaderId`. Trường `votedFor` trước đây đã bị loại bỏ.
CLI báo cáo cùng thông tin thẩm quyền và các lý do được trả về cho phần chẩn đoán node của Console.

Nếu không thể xác nhận việc giải phóng lease, thao tác step-down sẽ báo lỗi; controller cục bộ vẫn bị hạ cấp và lease trong cơ sở dữ liệu sẽ hết hạn như bình thường. Nó không bao giờ khẳng định rằng một controller khác đã tiếp quản. Việc tắt tiến trình cũng vô hiệu hóa các kết quả giành quyền/gia hạn đang chờ xử lý trước khi giải phóng thẩm quyền.

### Ranh giới nâng cấp {#upgrade-boundary}

Chuẩn bị phần mở rộng schema bổ sung và giữ lại một bản tạo phẩm khôi phục (rollback artifact) đã được xác minh trước khi thay thế một backend. Các tiến trình master/slave hiện có không cần bật tính năng điều phối cluster. Không trộn lẫn các controller dùng peer-election cũ và các controller dùng lease trong cùng một control plane đang bật: hãy tắt cơ chế bầu chọn cũ trên tất cả các thành viên trước khi đưa chế độ điều phối mới vào hoạt động. Riêng thay đổi này không tự động chuyển dịch các workload đang chạy hay chứng minh việc chuyển đổi dự phòng có trạng thái là an toàn.

## Đồng bộ cấu hình — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon tạo một trình theo dõi mã băm cấu hình (configuration hash tracker) khi quá trình khởi động cluster thành công trên một controller.
Trình theo dõi này cung cấp các hàm hỗ trợ so sánh và đồng bộ hóa. Việc phân phối tự động các tệp ecosystem giữa các controller chưa được tích hợp vào quá trình khởi động daemon. Hãy cấp phát các khai báo đã được rà soát trên từng controller một cách độc lập.

## Dịch vụ RPC `OmnitronFleet` — danh mục node {#omnitronfleet-rpc-service--node-inventory}

Tách biệt với các cluster. Một fleet là tập hợp bất kỳ các node đã đăng ký;
chúng không cần bầu chọn leader.

| Phương thức | Quyền hạn | Tác động |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Tất cả các node fleet đã đăng ký |
| `getNode({nodeId})` | viewer | Một node theo id |
| `getSummary()` | viewer | Tình trạng tổng hợp, số lượng |
| `registerNode(registration)` | operator | Thêm một node vào fleet |
| `removeNode({nodeId})` | operator | Xóa node |
| `setRole({nodeId, role})` | operator | Thăng cấp / hạ cấp |
| `drainNode({nodeId})` | operator | Đặt lệnh tạm dừng bố trí endpoint (`{ success, drainRevision }`); các tiến trình đang chạy vẫn hoạt động |
| `resumeNode({nodeId, drainRevision})` | operator | Xóa lệnh tạm dừng bố trí khi nhịp tim của node còn mới (`<= 30s`) và `drainRevision` khớp |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Xóa lệnh tạm dừng bố trí trên một node ngoại tuyến và đánh dấu nó là ngoại tuyến |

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

`FleetSummary` cũng báo cáo `drainingNodes` bên cạnh số lượng trực tuyến/ngoại tuyến. Thao tác drain đặt một lệnh tạm dừng tiếp nhận (admission hold) trên chính xác endpoint đó (`host` không phân biệt chữ hoa/thường + `port`) để các lượt bố trí mới bỏ qua nó trong khi các workload đang chạy vẫn trực tuyến cho đến khi được di chuyển hoặc dừng một cách tường minh.

### Trạng thái hoạt động (liveness) của fleet {#fleet-liveness}

Bộ lập lịch master tự cập nhật hàng đã đăng ký của chính nó theo khoảng thời gian kiểm tra sức khỏe đã cấu hình. Trạng thái sức khỏe và kết nối từ xa đến từ các lượt kiểm tra đối với các node đã đăng ký và các quan sát mesh đã xác thực. Một caller không thể cập nhật trạng thái hoạt động của một node tùy ý chỉ bằng cách cung cấp ID của nó.

Ngưỡng phát hiện ngoại tuyến của fleet được điều khiển bởi
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(mặc định là `90_000 ms`).

## `OmnitronNodes` — quản lý node mở rộng {#omnitronnodes--extended-node-management}

Dịch vụ fleet nắm giữ danh sách đăng ký trực tiếp (live registry); `OmnitronNodes` nắm giữ
**danh mục đã đăng ký (registered inventory)** (các node đã khai báo, thông tin xác thực SSH, lịch sử sức khỏe). Chúng có phần giao thoa nhưng phục vụ các mục đích khác nhau.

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

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` trả về
lịch sử sức khỏe được chia nhóm theo các phân đoạn thời gian. Ứng dụng web sử dụng
dữ liệu này cho các thanh trạng thái khả dụng màu xanh lục/vàng/đỏ.

| Tham số | Mặc định (phương thức RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 phút mỗi bucket) |

Mỗi bucket báo cáo tỷ lệ thời gian hoạt động ping / omnitron dưới dạng phần trăm
`0.0–1.0`. (Worker health-monitor của daemon giữ cửa sổ
lưu trữ dài hơn — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — nhưng các thiết lập đó quản lý việc lưu trữ lượt kiểm tra, không phải
cửa sổ mặc định của phương thức này.)

## Đồng bộ trạng thái — Dịch vụ `OmnitronSync` {#state-sync--omnitronsync-service}

Cơ chế nhân bản master-slave. Các slave thu thập cục bộ các metric, log, trace và sự kiện cảnh báo. Master kéo các lô dữ liệu qua kết nối Netron đã xác thực mỗi 15 giây, nạp chúng vào hệ thống, sau đó xác nhận các ID đã được chấp nhận, bị trùng lặp hoặc bị loại bỏ tường minh. Các mục thất bại vẫn ở trạng thái chờ xử lý.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `drainBuffer({limit?})` | Phía slave: kéo dữ liệu đang chờ mà không đợi chu kỳ đồng bộ định kỳ |
| `ackDrained({ids, receipt?})` | Giải phóng nguyên tử các ID và ghi nhận kết quả đã commit, đã loại bỏ hoặc chưa được xác minh |
| `getSyncStatus()` | Dung lượng byte/tuổi hàng đợi đo được, lịch sử biên nhận bền vững, tiến trình liên tục và các mất mát đã ghi nhận |

Đối với lịch sử được lưu giữ, hãy sử dụng `readUnverifiedMetrics` và `acknowledgeReconciliation` thông qua [đối soát từ controller](#reconcile-historical-metric-receipts). Các phương thức chỉ dành cho máy `issueAlertDrill` và `inspectAlertDrill` cung cấp phía worker của [diễn tập gửi cảnh báo](./observability.md#alert-drill).

### Thông tin xác thực kết nối {#connection-credentials}

Đối với các node đã đăng ký, controller luôn mở một SSH tunnel qua Xec tới daemon và chỉ trình bày bearer token của mình cho listener loopback dạng số. Một cổng TCP công khai có thể kết nối được chỉ cho phép kiểm tra trạng thái sống (liveness probe). Trình quay số mesh tích hợp sẵn tạo một thông tin xác thực `service_role` có thời hạn năm phút cho mỗi node. Nó gia hạn thông tin xác thực đó trên cùng một peer Netron 30 giây trước khi hết hạn, gộp chung các lời gọi đồng thời và các lượt đọc heartbeat. SSH tunnel và các tác vụ đang chạy vẫn được giữ nguyên. Node tự kiểm tra độc lập danh tính đã ký và thời hạn của nó trên mỗi lần gọi.

Việc gia hạn thông tin xác thực có thời hạn chót là mười giây. Nếu thất bại, tác vụ đang chờ sẽ không được gửi đi và hệ thống sẽ kết nối lại bằng một thông tin xác thực mới; nó không phát lại một thao tác thay đổi trạng thái ứng dụng. Chữ ký bị từ chối sẽ xóa khóa bí mật ký của node đang lưu trong bộ nhớ đệm, trong khi lỗi quá thời gian truyền tải (transport timeout) không quy kết rằng khóa bí mật bị sai. Trạng thái mesh công khai `credentialExpiresAt`, `credentialRefreshedAt` và `lastCredentialError`, mà không để lộ dữ liệu thông tin xác thực. CLI và Console phân biệt danh tính đã hết hạn với kết nối đã xác thực khỏe mạnh.

Hãy cập nhật master trước các node khi áp dụng thời hạn token theo từng lời gọi: các master cũ hơn không thể gia hạn danh tính của một peer đã được tiếp nhận. Một trình quay số tùy chỉnh có thể cung cấp `refreshCredential` và `expiresAt`; thông tin xác thực không thể gia hạn đòi hỏi phải thiết lập kết nối mới sau khi hết hạn. Một kết nối thuần chưa xác thực có thể kiểm tra trạng thái sống nhưng không thể nhân bản dữ liệu.

Xác thực mesh yêu cầu daemon từ xa xác nhận một chủ thể `service_role` với thời hạn hữu hạn. Một lệnh ping chứng minh khả năng kết nối tới. Việc đọc phiên bản bản phát hành để tiếp nhận, thăm dò outbox và phát hành lệnh đều yêu cầu peer đã xác thực. Nhiều ID node đã đăng ký cùng trỏ tới một địa chỉ daemon sẽ khiến địa chỉ đó không khả dụng cho việc điều khiển cho đến khi thông tin đăng ký không còn nhập nhằng.

Các lượt triển khai stack sử dụng cùng host daemon, cổng và ID node tùy chọn đã đăng ký giống như mesh. Lỗi ở registry hoặc trust-store sẽ dừng quá trình triển khai trước khi điều phối SSH.

Đối với quá trình khởi tạo SSH, hãy đối chiếu dấu vân tay (fingerprint) của máy chủ quan sát được với một bản sao tin cậy độc lập trước khi phê duyệt nó. Quy trình tự động hóa sử dụng pin đã đăng ký cho đúng host, cổng SSH và người dùng. Nếu không có pin, Xec yêu cầu một mục khớp sẵn có trong tệp `known_hosts` của tài khoản controller. Một máy mới cần có quyết định tin cậy tường minh trước khi có thể nhận thông tin xác thực. [Kiểm tra và phê duyệt khóa máy chủ.](./terminal.md#verify-the-host-before-connecting)

### Cấu hình đồng bộ — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Được thiết kế cho cơ chế nhân bản **nhất quán cuối cùng (eventually consistent)**:
- Các slave đệm những danh mục dữ liệu đã bật trong SQLite WAL cục bộ với `synchronous=FULL`. Ngân sách byte được cấu hình có thể loại bỏ các mục chưa gửi cũ nhất; các mất mát này đều được ghi nhận.
- Quá trình kéo từ master tiếp tục sau khi kết nối lại và xác thực thành công; các mục thất bại vẫn nằm trong bộ đệm.
- Việc thử lại kết nối sử dụng thuật toán exponential backoff; các tiến trình ứng dụng vẫn tiếp tục hoạt động độc lập.
- Các lô dữ liệu có tính lũy đẳng (idempotent) — an toàn khi thử lại.
- Giải quyết xung đột: dấu thời gian của master thắng đối với cấu hình; dữ liệu của slave chỉ có thể ghi nối thêm (append-only).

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

Nếu master ngoại tuyến, các ứng dụng trên slave vẫn tiếp tục chạy độc lập. Cơ chế nhân bản lưu giữ dữ liệu tối đa theo ngân sách bộ đệm đã cấu hình. Khi master hoạt động trở lại, dữ liệu đang chờ sẽ được rút dần trong các lượt quét tiếp theo; trạng thái đồng bộ cũng lưu giữ bằng chứng về mọi mất mát nếu có.

### Đọc riêng biệt kết nối, tồn đọng và chuyển phát {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` và trang chi tiết node trong Console sử dụng cùng một cách diễn giải thông qua điểm vào an toàn cho trình duyệt `@omnitron-dev/omnitron/sync-reading`:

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

Một kênh RPC đã kết nối chỉ chứng minh khả năng liên lạc được, không chứng minh việc nhân bản. Cần có một trạng thái mới trước khi master báo cáo tiến độ. Hàng đợi trống là đã rút cạn (`drained`); một xác nhận gần đây cùng hàng đợi có tuổi thấp là đang theo kịp (`keeping up`). Dữ liệu chờ cũ là đang bắt kịp (`catching up`), và hàng đợi không có xác nhận gần đây là đang bị trễ (`behind`). Các khoảng thời gian được đo trên node nguồn để sự lệch đồng hồ giữa các máy chủ không tạo ra độ trễ ảo.

Các node mới báo cáo chính xác số byte payload UTF-8. `bufferSize` bao gồm các payload đang chờ; `retainedBufferSize` còn bao gồm cả các mục đã giải phóng đang chờ hết thời hạn lưu giữ. Cả hai đều không phải là kích thước hệ thống tệp của SQLite, các chỉ mục hay tệp WAL của nó. Một bản ghi đơn (singleton) được duy trì bởi các trigger giao dịch kết hợp với các thao tác tìm kiếm theo chỉ mục cung cấp trạng thái mà không cần quét toàn bộ hàng đợi ở mỗi lần thăm dò. Các lược đồ cũ sử dụng cơ chế dự phòng bằng cách đo đạc trực tiếp.

Đối tượng `evidence` tùy chọn vẫn tồn tại sau khi thay thế daemon và qua các chu kỳ lưu giữ thông thường:

| Trường | Ý nghĩa |
| ------ | ------- |
| `epoch`, `since`, `firstTrackedId` | Phạm vi lịch sử được ghi nhận; không suy diễn bất kỳ đảm bảo nào cho dữ liệu trước đó |
| `producedThrough` | Số thứ tự cục bộ cao nhất được sinh ra trong bộ đệm này |
| `releasedThrough` | Chuỗi thứ tự liên tục không còn ở trạng thái chờ; có thể bao gồm các mục bị loại bỏ hoặc bị đẩy ra |
| `committedThrough` | Các biên nhận payload bền vững liên tục tính từ `firstTrackedId`; dừng lại tại mục đang chờ, chưa xác minh hoặc bị mất |
| `committedRows` | Các mục được xác nhận bởi lần commit cơ sở dữ liệu ban đầu hoặc quá trình đối soát gắn với payload sau đó |
| `discardedRows` | Các mục bị từ chối vĩnh viễn đã được giải phóng sau khi ghi nhận việc từ chối |
| `unverifiedRows` | Các mục đã giải phóng nhưng không có bằng chứng payload bền vững |
| `evictedRows` | Các mục chưa được chuyển phát bị xóa do giới hạn bộ đệm cục bộ |
| `lastCommittedAt`, `lastLossAt` | Dấu thời gian được lưu bền vững cho các lần commit đã xác nhận và các mất mát đã biết |
| `reconciliation` | Các giá trị `verifiedRows`, `restoredRows`, `lastReconciledAt` về sau và phạm vi bằng chứng (`master` hoặc `source`) |

Giá trị `unverifiedRows` bằng 0 bao phủ kỷ nguyên (epoch) được ghi nhận này tính từ `firstTrackedId`. Các hàng cũ hơn trong bộ đệm có thể có `syncOutcome = NULL` vì bộ tiếp nhận của chúng có từ trước khi có cơ chế hạch toán biên nhận. Sự thiếu vắng đó không khẳng định việc lưu trữ bền vững hay mất mát; chúng nằm ngoài ranh giới đối soát này và không được âm thầm chứng nhận.

Các trường số thứ tự này là chuỗi, nhằm bảo toàn độ chính xác của số nguyên. Ranh giới đứng trước mục được theo dõi đầu tiên có nghĩa là chưa có biên nhận liên tục nào được chứng minh. Các bộ đếm áp dụng cho kỷ nguyên theo dõi đã nêu. Các mất mát vẫn hiển thị ngay cả khi hàng đợi trở nên trống; một lần khởi động lại hay lượt dọn dẹp theo thời gian lưu giữ không được phép xóa chúng.

Master lưu bền vững kết quả của mỗi biên nhận trong cùng một giao dịch với dữ liệu của nó. Phản hồi bị mất và lô dữ liệu gửi lặp lại vẫn giữ nguyên kết quả đó: một lần loại bỏ trước đây không bao giờ trở thành một bản sao đã commit. Nếu việc ghi nhận loại bỏ thất bại, nguồn sẽ giữ mục đó ở trạng thái chờ. Bắt đầu từ migration `015_persistent_metrics`, các metric được ghi thông qua adapter PostgreSQL của Titan trong cùng giao dịch đó. Do đó, các biên nhận thành công chứng minh cả payload lẫn bản ghi sổ cái của nó đều đã được commit. Dấu thời gian đo gốc và node nguồn đã xác thực được bảo toàn.

Trên các daemon slave đã cập nhật, adapter SQLite của Titan ghi lịch sử biểu đồ và outbox nhân bản trong một giao dịch. Một lần ghi outbox thất bại sẽ hoàn tác cả hai; các lần thử lại với cùng ID mẫu sẽ không đưa bản sao trùng vào hàng đợi. Cơ chế này thay thế mốc thăm dò (polling watermark) vốn có thể bỏ sót các mẫu đến trễ. Quá trình dọn dẹp lưu giữ biểu đồ không bao giờ xóa các mục outbox chưa được chuyển phát.

Các `unverifiedRows` lịch sử không tự động được nâng cấp trạng thái khi nâng cấp hệ thống. Một đích đến lưu trong bộ nhớ cũ hơn có thể đã nhận giá trị mà không lưu bền vững các mẫu gốc của chúng. Các node cũ hơn có thể nhận các biên nhận bền vững mới ngay lập tức, nhưng cần bản cập nhật backend của riêng chúng để có được outbox cục bộ nguyên tử. Giới hạn bộ đệm và các bộ đếm mất mát đã biết vẫn tiếp tục áp dụng; xem [chẩn đoán lưu trữ bền vững metric](./observability.md#metric-persistence-and-confirmation).

### Đối soát biên nhận metric lịch sử {#reconcile-historical-metric-receipts}

Sử dụng `omnitron --json node reconcile <node>` để kiểm tra các mục metric đã giải phóng nhưng vẫn được lưu giữ. Thêm `--restore` khi có chủ đích sửa chữa phần lịch sử đã xác định. Các trang được giới hạn theo số mục và số byte, cố định kỷ nguyên/ranh giới nguồn và trả về một con trỏ keyset. Hoạt động thu thập và nhân bản thông thường vẫn tiếp tục độc lập.

Một mẫu chỉ khớp khi tên metric, ứng dụng, node nguồn, các nhãn, dấu thời gian gốc và giá trị của nó đều khớp. Các biểu đồ đã lấy mẫu lại không phải là mẫu nguồn chính xác. Việc tái sử dụng một danh tính với nội dung khác sẽ làm giao dịch thất bại. Lịch sử bị thiếu được khôi phục bằng cùng danh tính mẫu ổn định và adapter PostgreSQL của Titan như quá trình nạp thông thường. Việc khôi phục một điểm dữ liệu cũ không thay thế giá trị gauge mới nhất.

Nhật ký `sync_reconciliations` của master ghi nhận một bằng chứng `present` hoặc `restored` mới, mã băm payload, danh tính mẫu, kỷ nguyên nguồn, kết quả sổ cái ban đầu, ID biên nhận và thời điểm xác minh. Các mẫu đã khôi phục, bằng chứng và bộ đếm tổng hợp được commit cùng nhau. Khẳng định `sync_ingested` ban đầu được bảo toàn: một lượt sửa chữa hôm nay không chứng minh rằng bộ tiếp nhận cũ đã commit dữ liệu tại thời điểm chuyển phát ban đầu.

Ở phía nguồn, bằng chứng phải khớp với payload bất biến vẫn còn được lưu giữ và đúng kỷ nguyên. Nhật ký của nó, việc giảm `unverifiedRows` và tăng `committedRows` được commit trong một giao dịch SQLite WAL/FULL duy nhất. Lượt xác nhận giữ trước quyền ghi SQLite trước khi đọc snapshot nguồn, nhờ vậy luồng nạp trực tiếp đồng thời không thể làm mất hiệu lực việc nâng cấp từ đọc sang ghi bị trì hoãn. Giá trị `syncOutcome` và `syncedAt` ban đầu không thay đổi. Các trang lặp lại và phản hồi bị mất không thể đếm hoặc khôi phục một mục hai lần. Hãy thử lại cùng con trỏ đó sau khi gặp lỗi; không cần đặt lại hàng đợi hay khôi phục cơ sở dữ liệu. Các danh mục khác, các payload đã bị cắt tỉa, các mục bị từ chối, nội dung xung đột và kỷ nguyên khác không thể được chứng nhận bởi luồng khôi phục metric này.

Nhật ký tùy chọn này có lịch sử `sync_reconciliation_migrations` được kiểm tra tổng kiểm (checksum) riêng, sử dụng trình chạy migration công khai của Omnitron thông qua Titan/Kysera. Nó thêm hai bảng và giữ nguyên registry lõi. Một worker đã được rà soát được build từ cùng mã nguồn có thể đối soát một node cũ hơn song song với daemon đang chạy của nó, mà không làm thay đổi quyền sở hữu ứng dụng hay các service unit. Hãy ghim và xác minh worker, sử dụng các phụ thuộc native sẵn có của node, và thử mở lại cơ sở dữ liệu của nó bằng runtime cũ hơn trước. CLI thông thường sử dụng RPC và không bao giờ ngầm cài đặt worker.

Việc khôi phục tuân thủ `monitoring.metrics.historyMaxAge`; dữ liệu đã commit trước đó bị thiếu sau thời hạn lưu giữ sẽ không bị âm thầm hồi sinh. Một bằng chứng ghi nhận một lần commit trong quá khứ, không phải việc lưu giữ payload vô thời hạn hay tính khả dụng của bản sao/bản sao lưu. Nhật ký bằng chứng lưu giữ các mã băm và danh tính độc lập với thời hạn lưu giữ biểu đồ và hàng đợi, không lưu toàn bộ payload. Khi vẫn còn bất kỳ khoảng trống lịch sử chưa được giải quyết hoặc mất mát đã ghi nhận nào, ranh giới liên tục sẽ giữ thái độ thận trọng và có thể đứng tại ranh giới cũ của nó. Nó chỉ tiến qua vùng bất định đó khi mọi khoảng trống đã được xử lý và không còn mất mát đã biết nào. CLI và Console phân biệt số lượng đã xác minh/đã khôi phục với phần lịch sử chưa được giải quyết; một nhật ký bằng chứng không thể đọc được vẫn là một lỗi chẩn đoán tường minh.

### Lịch sử trước khi có biên nhận bàn giao {#history-before-delivery-receipts}

Dữ liệu trước `firstTrackedId` không có bằng chứng bàn giao bền vững ban đầu. Lệnh `node reconcile` thông thường chủ đích chỉ hoạt động trong phạm vi ranh giới đã theo dõi. Một cuộc kiểm toán lịch sử lưu giữ riêng biệt có thể xác định những gì đang tồn tại hiện nay mà không viết lại các khẳng định ban đầu hoặc đẩy ranh giới đó lùi lại.

Thực hiện theo thứ tự sau khi khôi phục lịch sử cũ:

1. Bảo toàn các snapshot SQLite nhất quán trên các node nguồn của chúng trước khi cơ chế lưu giữ hàng đợi xóa thêm bằng chứng. Kiểm kê các snapshot cũ hơn và các bản sao lưu PostgreSQL; loại trừ các cơ sở dữ liệu kiểm thử xác thực và các bản ghi smoke-test tổng hợp.
2. Xác minh các danh tính nguồn chồng chéo dựa trên toàn bộ nội dung của chúng. Hợp nhất các snapshot lặp lại theo chuỗi bộ đệm gốc hoặc UUID log. Ghi lại mã băm tệp nguồn, khoảng thời gian chính xác, số lượng dòng và bất kỳ dải chuỗi nào bị thiếu.
3. Đối chiếu các trang có giới hạn với đích đến. Một metric phải khớp với tên, giá trị, dấu thời gian gốc và các nhãn đã chuẩn hóa của nó. Một gauge được lấy mẫu lại không phải là phép đo gốc. Các log SQLite cũ lưu giữ độ chính xác mili giây thay vì chuỗi micro giây đã truyền: hãy so sánh ở độ chính xác được lưu giữ, bao gồm tất cả các trường có cấu trúc và số lượng bản ghi bằng nhau.
4. Chỉ khôi phục các bản ghi đủ điều kiện bị thiếu. `reconcileHistoryPage` sử dụng bộ điều hợp giao dịch PostgreSQL của Titan; các payload, bằng chứng trang và bộ đếm tiến độ được commit cùng nhau với các thiết lập PostgreSQL bền vững. Giữ rõ ràng giao thức truyền tải đã xác thực, runtime gốc và giới hạn bộ nhớ/trang trong worker bảo trì đã được rà soát. Daemon không bao giờ tự động cài đặt hoặc thực thi ngầm một worker như vậy.
5. Lặp lại phép so sánh nội dung chỉ đọc sau khi khôi phục. Bảo toàn các snapshot và báo cáo kiểm toán, bao gồm mọi dải chưa được giải quyết hoặc giới hạn về độ chính xác.

Các tệp thô có thể cung cấp thêm các sự kiện không có trong các snapshot cơ sở dữ liệu. Hãy bảo toàn các tệp gốc trên máy chủ của chúng, bao gồm một dải byte cố định đối với các tệp đang hoạt động. Chỉ nhập các bản ghi có dấu thời gian tuyệt đối đáng tin cậy và danh tính sự kiện không mơ hồ. Kiểm tra cả toàn bộ nội dung có cấu trúc lẫn thời gian và thông điệp của sự kiện hiện có trước khi chèn: sự sai lệch metadata là một trường hợp chưa được giải quyết rõ ràng, không phải là sự cho phép thêm bản sao hoặc ghi đè lên dòng cũ. Giữ lưu trữ các dòng không có ngày tháng và các bản ghi nhiều dòng chưa hoàn chỉnh; số dòng vật lý không phải là số lượng sự kiện bị mất.

Sự trùng lặp thời gian/thông điệp chỉ có thể được giải quyết khi có thêm bằng chứng danh tính. Ví dụ, hai bản ghi vòng đời liền kề có thể chỉ định các giá trị `workerId` khác nhau tại cùng một mili giây. Hãy so sánh các dòng gốc, mã băm của chúng và tất cả các trường đã lưu trữ trước khi coi chúng là hai sự kiện riêng biệt. Chỉ riêng một giá trị metadata khác nhau không đủ để kết luận sự kiện bị thiếu hay cùng một sự kiện đã bị biến đổi.

Ghi nhận một quá trình khôi phục đã được rà soát dưới dạng một `HistoryManifest` mới với `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (từ `historyGapDigest`), `evidenceDigest` và một `explanation` ngắn gọn. Tham chiếu phải khớp với một nguồn đã được xác minh trước đó trên cùng một node và danh mục, với số lượng khoảng trống dương đã biết bằng với số lượng dự kiến của nguồn mới. Manifest gốc và các bằng chứng trang vẫn giữ nguyên không đổi. Số lượng không xác định, dấu vân tay bị thay đổi, các bản khôi phục xung đột và các bản ghi đã hết hạn không thể đóng một khoảng trống. Chỉ giao dịch cuối cùng chứa đầy đủ mọi dòng dự kiến và chuỗi băm chính xác mới xuất ra bằng chứng khôi phục riêng biệt. Đây là các thao tác bảo trì được rà soát, không phải một RPC mới chấp nhận các cờ giải quyết tùy ý.

`sync_history_sources` lưu trữ các manifest bất biến và tiến độ; `sync_history_pages` lưu trữ các mã băm trang theo thứ tự và kết quả commit. Lịch sử migration có checksum riêng của chúng sử dụng trình chạy Omnitron/Titan/Kysera. Các trang tạo thành một chuỗi băm có digest cuối cùng và tổng số dòng phải khớp với manifest nguồn. Một phản hồi bị mất có thể phát lại cùng một trang; dữ liệu bị thay đổi, chuỗi bị đứt hoặc danh tính xung đột sẽ làm giao dịch thất bại. Một lần nhập một phần vẫn được đánh dấu rõ ràng là chưa hoàn chỉnh. Quá trình thu nạp thông thường, các gauge trực tiếp, bộ đếm nguồn và quyền sở hữu ứng dụng không bị ảnh hưởng.

Kiểm tra độ phủ bằng `omnitron node check <node>` hoặc mở rộng mục **History before receipts · coverage and gaps** trong phần chẩn đoán node của Console. Cả hai đều đọc cùng một `history` DTO: khoảng thời gian nguồn, số dòng đã kiểm tra/dự kiến, số lượng hiện có/đã khôi phục, thời gian xác minh, độ chính xác dấu thời gian được lưu giữ và các khoảng trống rõ ràng. Một khoảng trống đã khôi phục hiển thị phần giải thích, thời gian xác minh và ID nguồn riêng biệt dưới mục `resolved`; các khoảng trống chưa được giải quyết vẫn hiển thị. Một dải nguồn đã xác minh không chứng thực cho lịch sử trước đó. Số lượng dòng bị thiếu chưa biết vẫn giữ trạng thái chưa biết; một hàng đợi trống không thể biến nó thành bằng không.

Tuân thủ chính sách lưu giữ đã cấu hình trong quá trình sửa chữa. Quá trình khôi phục metric từ chối các điểm vượt quá giới hạn lịch sử của nó. Các log bị thiếu nằm ngoài giới hạn log đã chọn được tính là `expiredRows` và vẫn nằm trong các bản lưu trữ nguồn được bảo toàn; chúng không bị chèn lại chỉ để rồi bị dọn dẹp một lần nữa. Các bằng chứng commit mô tả một cuộc kiểm toán tại một thời điểm cụ thể, không phải sự lưu giữ vĩnh viễn mọi payload. Các bản sao lưu cơ sở dữ liệu có thể chứng minh độc lập các UUID log hiện có và toàn bộ nội dung của chúng mà không cần tạo bản sao thứ hai trong bảng đang hoạt động.

### Các gói node gốc có thể tái tạo {#reproducible-native-node-bundles}

Chuẩn bị các bản cập nhật daemon gốc song song với phiên bản đang chạy. Một gói bao gồm `package-lock.json` được cài đặt bằng `npm ci --omit=dev`; trình cài đặt từ chối mọi thay đổi đối với tệp lock đó trước khi xuất bản thư mục ứng viên. Các gói cũ hơn không có tệp lock vẫn giữ nguyên đường dẫn cài đặt của chúng, nhưng phiên bản các dependency bắc cầu không được đóng băng. Hãy đính kèm và xác thực tệp lock khi chuẩn bị triển khai lặp lại trên toàn đội máy.

Việc cài đặt và kích hoạt được tách riêng. Quá trình cài đặt xác minh mã băm của gói lưu trữ, cài đặt vào một thư mục đồng cấp mới, thực thi CLI của nó và ghi lại cây dependency kết quả. Việc tái sử dụng phiên bản đó sẽ xác minh toàn bộ biên nhận cài đặt của nó. Quá trình này không sửa chữa tại chỗ một bản phát hành đang chạy. Các dependency gốc phải được biên dịch và kiểm thử theo đúng hệ điều hành, kiến trúc và Node runtime của máy đích; một runtime đóng băng trên macOS không phải là một gói dành cho Linux.

Một daemon vẫn đang sở hữu các tiến trình ứng dụng cần được khởi động lại có kiểm soát để cập nhật toàn bộ node. Trước tiên, hãy ghi lại chính xác danh mục ứng dụng đang chạy và đã dừng, chính sách khởi động dự án, phiên bản framework hiện tại, đơn vị dịch vụ, trạng thái riêng tư và hàng đợi nhân bản. Mỗi ứng dụng phải khai báo liệu các dependency của nó là độc lập hay cung cấp một hợp đồng liên kết framework có thể đảo ngược. Xác minh cả liên kết ứng viên lẫn việc khôi phục liên kết trước đó trên các bản sao cô lập trước khi bảo trì. Bảo toàn các bản phát hành ứng dụng, thông tin xác thực và dữ liệu trong quá trình rollback; không bao giờ khôi phục một cơ sở dữ liệu nhân bản cũ đè lên các mục được thu thập sau bản sao lưu.

Trước khi kích hoạt, Omnitron đọc các khai báo bootstrap trên đĩa của các ứng dụng từng trực tuyến trước đó bằng trình đọc cô lập của bản ứng viên, tệp thực thi Node đang phục vụ, các tham số preload, thư mục làm việc và môi trường riêng tư. Nếu việc đọc thất bại, quá trình chuyển đổi sẽ bị từ chối trước khi bất kỳ tiến trình nào bị dừng hoặc dependency bị liên kết lại; CLI và Console nhận cùng một lỗi nâng cấp. Môi trường vẫn ở trên node và không được ghi vào danh mục kiểm kê hoặc biên nhận khôi phục. Các đường dẫn bootstrap giống nhau chỉ được kiểm tra một lần, các ứng dụng ngoại tuyến không được nhập, và các ứng dụng kiểu cũ vẫn được bảo vệ bởi các hợp đồng liên kết và trạng thái sức khỏe của chúng. Quá trình đọc có thời hạn tối đa là hai phút. Bước này xác thực trình nạp đối với các liên kết ứng dụng hiện tại; nó không thay thế việc kiểm thử các liên kết ứng viên trên các bản sao cô lập.

Việc đọc khai báo không nhập mọi module worker. Trước khi chuyển đổi một runtime ứng dụng cô lập hoặc được ghim phiên bản, hãy xác minh toàn bộ đồ thị dependency npm vật lý cũng như mã băm gói và các addon gốc. Một dependency được khai báo là `process`, `buffer` hoặc `events` là một gói npm ngay cả khi Node có module tích hợp sẵn trùng tên; một manifest thay thế bằng module tích hợp có thể vượt qua bước kiểm tra mã băm nhưng lại thất bại khi gặp lệnh import như `process/`. Hãy lưu giữ trình xác minh và snapshot dependency của từng đăng ký cùng với các artifact của nó, đồng thời từ chối các snapshot không đầy đủ trước khi dừng ứng dụng.

Cập nhật từng node một. Xác minh trạng thái sức khỏe, xác thực RPC và tiến độ nhân bản của mọi ứng dụng từng chạy trước đó trước khi chuyển sang node tiếp theo. Chỉ riêng việc daemon đang chạy không đáp ứng đủ bước kiểm tra này. [Quy trình chuyển giao backend](./backend-handoff.md) chỉ khả dụng sau một quá trình chuyển đổi chủ sở hữu thường trú được chuẩn bị riêng; một bản nâng cấp gói thông thường không âm thầm thay đổi quyền sở hữu tiến trình hoặc tài khoản hệ thống.

### Nâng cấp cuốn chiếu và thay thế cơ sở dữ liệu {#rolling-upgrades-and-database-replacement}

Nâng cấp master và các node một cách độc lập. Các master mới đính kèm một biên nhận có phiên bản với `committedIds` và `discardedIds`; các node cũ bỏ qua trường bổ sung này. Các node mới vẫn chấp nhận các xác nhận cũ và ghi nhận chúng là chưa được xác minh. Một worker chỉ đẩy dữ liệu tới một bộ thu tùy chỉnh cần hỗ trợ cơ chế kéo có xác thực trước khi nâng cấp controller của nó. Kiểm tra trạng thái mesh mới nhất và biên nhận mới trước khi tiếp tục triển khai.

Các ID đang chờ xử lý hiện có vẫn giữ nguyên trong quá trình migration SQLite. Các mục mới được thêm vào sử dụng một epoch bộ đệm ngẫu nhiên bền vững và số thứ tự trên đường truyền. Do đó, một cơ sở dữ liệu cục bộ mới không thể xung đột với các ID của cơ sở dữ liệu trước đó trong sổ cái của master. Biên nhận từ một epoch khác sẽ bị từ chối. Khôi phục một snapshot cơ sở dữ liệu không tương đương với việc tạo một cơ sở dữ liệu mới: hãy khôi phục toàn bộ trạng thái của nó cùng nhau và phối hợp phát lại với master. Không sao chép bảng hoặc đặt lại chuỗi theo cách thủ công.

Bằng chứng SQLite sử dụng trình chạy migration công khai của Omnitron, được hỗ trợ bởi Titan và Kysera. Các thay đổi schema và lịch sử migration được commit cùng nhau. Quá trình migration mang tính bổ sung và không có cơ chế rollback tự động mang tính phá hủy. Các master cũ hơn có thể xác nhận các lô node mới, nhưng biên nhận của chúng vẫn ở trạng thái chưa được xác minh. Sau khi một node bắt đầu phát ra các ID có gắn epoch, việc hạ cấp tệp nhị phân của nó đòi hỏi một kế hoạch tương thích rõ ràng: một producer cũ hơn sẽ quay lại sử dụng ID dạng số và có thể gửi lại một mục đang chờ xử lý dưới một khóa sổ cái khác. Các kiểm tra tính tương thích ở backend bao phủ cả bộ đăng ký migration của master lẫn của node cục bộ. Migration `014_replication_receipts` của master đánh dấu các kết quả lịch sử là chưa được xác minh vì các lần loại bỏ trước đó không thể được suy luận một cách đáng tin cậy. Sổ cái chống trùng lặp có một cửa sổ thời gian lưu giữ; nó không phải là một kho lưu trữ exactly-once không giới hạn.

## Phân phối bản cập nhật hệ thống Linux {#linux-system-delivery}

Một host Linux đã đăng ký có thể nhận operator đạt chuẩn và kế hoạch cho host trong khi các dịch vụ hiện tại vẫn tiếp tục chạy. Hãy xem việc phân phối và kích hoạt là hai bước phê duyệt riêng biệt. Sử dụng tài khoản quản trị viên và lưu giữ các ID hộp thư đến (inbox ID), giá trị băm manifest (manifest digest) và bản rà soát (review) gốc cho từng host.

| Giai đoạn | Lệnh | Bằng chứng cần lưu giữ |
| --- | --- | --- |
| Xác định host | `omnitron fleet rollout delivery-recipient <node>` | Thông tin đăng ký quản trị đã ghim. Lệnh này đọc bản ghi trên controller mà không liên hệ tới node. |
| Tiếp nhận gói lưu trữ receiver | `omnitron fleet rollout import-receiver-catalog <directory>` | Bản rà soát danh mục cục bộ của gói lưu trữ gốc và bằng chứng kiểm định độc lập. |
| Gắn kết receiver | `omnitron fleet rollout import-receiver <binding>` | Inbox ID cục bộ và manifest cho bên nhận đã chọn. |
| Cài đặt receiver | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` trả về một digest. `install` và `inspect` yêu cầu digest đó cùng với manifest gốc. Việc cài đặt giữ nguyên lựa chọn runtime hiện tại. |
| Nhập operator hoặc kế hoạch | `omnitron fleet rollout delivery-import <binding>` | Một hộp thư đến cục bộ và manifest riêng cho mỗi lần phân phối. |
| Phân phối các đầu vào | `omnitron fleet rollout delivery <operation> <inboxId>` | Lưu giữ digest bên nhận từ `review`. Sử dụng nó cho `operator` hoặc `plan`, cũng như cho `inbox-status` hoặc `inspect` về sau. |
| Rà soát việc chuyển đổi | `omnitron fleet rollout system-transition prepare <inboxId>` | Sử dụng hộp thư đến của **plan**, manifest của nó, bản rà soát bên nhận và phiên bản lựa chọn native. Kiểm tra các stack, số lượng ứng dụng và container trả về trước khi phê duyệt. |
| Theo dõi chuyển đổi trực tiếp | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` | Kiểm tra các bản xem trước runtime được lưu giữ, tiếp tục theo dõi sau khi mất kết nối SSH/controller, hoặc đối soát một bản cài đặt trực tiếp đã hoàn tất độc lập trên kế hoạch schema-5 chưa thực thi (`observe-external --review <sha256>` sử dụng digest biên nhận `runtime update status --journal` đã được host chấp nhận) mà không dừng workload hay chạy lại `apply`. |
| Cặp user-manager trên Linux | `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Đặt gói lưu trữ operator user-manager đạt chuẩn (`xec host-operator --user-pair`), theo dõi và phân phối kế hoạch `userDeploymentPolicy` schema-1, đồng thời thực thi hoặc theo dõi lệnh user-pair thường trú đã được phê duyệt (`xec update deploy <policy>` với `kind: 'user'`). |

Đây là tên các lệnh. Hãy dùng `--help` của CLI đã ghim để xem các tham số đầu vào bắt buộc. Chỉ thao tác `apply` của quá trình chuyển đổi mới có thể yêu cầu thực hiện chuyển đổi đã rà soát. Cả `apply` và `recover` đều yêu cầu digest chuẩn bị gốc trong `--review`, bên cạnh digest bên nhận trong `--recipient-review`.

Đối với việc thay thế nguội trực tiếp không cần can thiệp A→C cho cả ba vai trò trên Linux systemd (bao gồm systemd 249, sử dụng các đối số `systemd-run` nguyên văn), hãy dùng `xec update deploy <policy>` hoặc `xec update host-auto <policy>` khi ứng viên C công bố `directPairRestartProtocol: 1` (đã kiểm định trên Node `22.23.4` hoặc `24.10.0` với hai biên nhận build native liên tiếp `[A, C]`, diễn tập rollback tự động sau 3 lần kiểm tra không đạt sức khỏe trong ít nhất 30 giây). Đối với các host Linux user-manager (`kind: 'user'`), `xec host-operator <commit> ... --user-pair` đăng ký gói lưu trữ operator user-manager đã xác minh tại `$OMNITRON_HOME/user-pair-operators/<review>`, và `xec update deploy <policy>` điều phối bước dàn dựng backend một bản rà soát (single-review), giữ/xác minh/giải phóng gateway (`omnitron stack maintenance --user-hold <hex>`), và bàn giao user-pair thường trú (nơi `verifyManagedBoot` xác thực lại các biên nhận đã cài, tệp thực thi, hạ tầng và cây phát hành xuyên suốt các lần khởi động lại thường trú). Dùng `xec update fetch <commit> ... --baseline-catalog <file>` để tách việc tải gói lưu trữ khỏi các khóa đọc (reader lock) đối chiếu với tệp `NATIVE.json` đã rà soát, `xec update supersede-deploy <node-id> <request-id> --accepted <file>` để thu hồi mục `pending: 'prepare'` đã lỗi thời trong nhật ký cục bộ sau một bản cài đặt trực tiếp đã được chấp nhận (tuyệt đối không dùng cho một lần `apply` chưa chắc chắn), và `xec host-client` để tạo trình khởi chạy quyền `0700` hạ quyền root qua `runuser` cho CLI đã chọn của tài khoản dịch vụ.

**Nếu phản hồi bị mất**, hãy giữ nguyên cùng hộp thư đến đó. Với cài đặt receiver, hãy dùng `receiver inspect`. Với phân phối thụ động, hãy đối chiếu `delivery inbox-status` với `delivery inspect`. Với quá trình chuyển đổi, hãy kiểm tra `system-transition status` / `observe` cùng các biên nhận thực thể (instance) và operator gốc trước khi cân nhắc khôi phục. Việc gửi thêm một yêu cầu `apply` khác có thể làm gián đoạn quá trình chuyển đổi đang diễn ra.

### Nơi host tiếp quản {#linux-host-operations}

Trên bên nhận, `omnitron service system-delivery` kiểm tra endpoint đã ghi danh, tài khoản và thực thể vật lý trước khi nhận tệp. `omnitron service system-preview` đọc cả hai bản xem trước runtime được lưu giữ dưới tài khoản dịch vụ, và `omnitron service system-transition` (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`) giám sát quá trình chuyển đổi cặp systemd đã được rà soát. Đối với các host Linux user-manager, `omnitron service user-operator`, `user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`), cùng worker ẩn `omnitron service user-pair-maintenance` xử lý việc bố trí operator được cấp thuê, gắn kết kế hoạch, giữ cổng gateway và thực thi dùng một lần. Cơ chế đối soát phía host có thể kiểm tra một thao tác bị gián đoạn. Khởi động chuyển tiếp sau khi thay thế bên ngoài yêu cầu một digest `review-forward` riêng biệt. `omnitron service system-transition-worker` là một worker ẩn do bộ máy chuyển đổi khởi chạy. Không gọi thủ công lệnh này.

Xem [hướng dẫn nâng cấp host 0.4.47](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md), [hướng dẫn triển khai](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/DEPLOYMENT.md) và [hướng dẫn năng lực cluster](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/CLUSTER-CAPACITY.md) để biết các đầu vào kiểm định, điều kiện tiếp nhận, chính sách năng lực replica và quy trình khôi phục.

### Năng lực cluster và tiếp nhận cuốn chiếu {#cluster-capacity-and-rolling-admission}

Khai báo trường tùy chọn `capacity` (`StackCapacity`) trên một stack trong `omnitron.config.ts` để tính toán số replica cần thiết (`serving + reserveNodes` dựa trên số kết nối đỉnh, số yêu cầu mỗi giây ở mức đỉnh và khoảng dự phòng) cùng chi phí host tối thiểu tùy chọn. Các đợt triển khai cluster cuốn chiếu sẽ tự động tạm dừng nếu còn ít hơn `required - 1` host sẵn sàng khác (với dữ liệu quan sát cũ không quá `<= 30s`), ưu tiên migration owner rồi đến các slot đã được xác nhận là trống hoặc đã dừng, và ghim việc phân bổ cơ sở dữ liệu Redis trên toàn stack trước khi chọn từng node. Kiểm tra và dàn dựng các bổ sung bằng `omnitron topology capacity <project> <stack> [--draft]`.

## Mô hình đa vùng {#multi-region-patterns}

Sử dụng một cluster ID và cơ sở dữ liệu thẩm quyền riêng biệt cho mỗi vùng (region) độc lập. Một control plane duy nhất xuyên vùng đòi hỏi mọi thành viên tham gia phải tiếp cận được cùng một primary có quyền ghi trong giới hạn ngân sách lease của mình. Các node được quản trị độc lập có thể sử dụng danh mục fleet và cơ chế nhân bản (replication) mà không cần ghi danh vào một cluster.

## Mất kết nối và chuyển đổi dự phòng cơ sở dữ liệu {#connectivity-loss-and-database-failover}

Một controller bị phân mảnh mạng sẽ mất thẩm quyền khả dụng khi việc gia hạn thất bại hoặc thời hạn cục bộ trôi qua. Một worker không thể đọc từ primary có thẩm quyền sẽ từ chối hiệu lực dừng mới. Một bản dự phòng chỉ đọc (readable standby) không thể cấp phép cho thao tác dừng. Sau khi khôi phục cơ sở dữ liệu, hãy đối chiếu lịch sử lease đã khôi phục với các epoch được bên nhận chấp nhận. Một epoch cũ hơn hoặc một incarnation xung đột ở cùng epoch đòi hỏi phải đối soát. Giữ nguyên các chủ sở hữu ứng dụng hiện tại và kiểm tra biên nhận của node trước khi thử lại một thao tác mới hoàn tất một phần.

## Vận hành {#operations}

| Mục tiêu | Lệnh |
| ---- | ------- |
| Kiểm tra trạng thái cluster | `omnitron cluster status` |
| Giải phóng quyền lãnh đạo hiện tại (quản trị viên) | `omnitron cluster step-down` |
| Đăng ký một node | `omnitron node add --name N --host H ...` |
| Kiểm tra tất cả node | `omnitron node check` |
| Liệt kê thành viên fleet & các lệnh giữ | `omnitron fleet list` |
| Đặt lệnh giữ điều phối (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Khôi phục hoạt động thành viên đã drain | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Giải phóng thành viên đã drain đang ngoại tuyến (quản trị) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Kết nối từng node | `omnitron node check <id>` |
| Diễn tập gửi cảnh báo | `omnitron node alert-drill <node> [--reconnect]` |
| Đối soát số liệu worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Trạng thái fleet | `omnitron fleet status` |
| Sức khỏe fleet | `omnitron fleet health` |
| Số liệu fleet | `omnitron fleet metrics` |

## Các phản mẫu cần tránh {#anti-patterns}

- **Xem leader quan sát được là thẩm quyền cho một tác động về sau.** Luôn yêu cầu epoch hiện hành tại giao dịch cơ sở dữ liệu hoặc bên nhận từ xa.
- **Dùng cơ sở dữ liệu độc lập cho các controller trong cùng một không gian tên điều phối.** Mọi bên cạnh tranh quyền lãnh đạo phải dùng chung một nguồn thẩm quyền có quyền ghi mà quá trình khôi phục của nó bảo toàn được các epoch.
- **Trộn lẫn bỏ phiếu ngang hàng (peer voting) kiểu cũ với PostgreSQL lease.** Chuyển đổi toàn bộ các thành viên đang bật thông qua một kế hoạch đã rà soát trước khi tiếp nhận công việc điều phối.
- **Xóa các hàng lease đã hết hạn.** Việc này sẽ đặt lại các fencing epoch; hãy giải phóng quyền sở hữu mà không xóa lịch sử của nó.
- **Chờ pool/lock không giới hạn.** Hãy cấu hình thời hạn cấp phát pool hữu hạn; bản thân các thao tác lease đã giới hạn sẵn các câu lệnh SQL và thời gian chờ lock.
- **Xem `OmnitronSync` như RPC độ trễ thấp.** Đây là cơ chế nhân bản theo lô với nhịp kéo (pull cadence) danh nghĩa từ master là 15 giây. Để điều phối giữa các daemon theo thời gian thực, hãy dùng RPC trực tiếp tới dịch vụ liên quan.
- **Chỉnh sửa `data/daemon-state.db` của slave và kỳ vọng thay đổi sẽ lan truyền.** Các slave nằm ở tuyến dưới của cấu hình master. Mọi chỉnh sửa sẽ bị ghi đè ở lần đồng bộ tiếp theo.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md#cluster-subsystem) — vị trí của cluster trong hệ thống
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronFleet`, `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — các trường cấu hình cluster
