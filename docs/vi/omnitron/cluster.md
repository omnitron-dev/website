---
sidebar_position: 9
id: "vi/omnitron/cluster"
slug: "/vi/docs/omnitron/cluster"
title: "Cluster và Fleet"
description: "Omnitron đa node — bầu chọn leader, nhân bản trạng thái và vận hành fleet."
locale: "vi"
canonicalId: "omnitron/cluster"
canonicalSha256: "f98991fae5b2aa71"
---

# Cluster và fleet {#cluster-fleet}

Khi bạn vận hành Omnitron trên nhiều hơn một node, có hai phân hệ phối hợp chúng: **cluster** (bầu chọn leader, tính nhất quán của control plane) và **fleet** (danh mục node, truy vấn liên node).

Trang này trình bày cả hai phân hệ. Nếu bạn chỉ vận hành trên một node duy nhất thì có thể bỏ qua — không có thành phần nào dưới đây chạy nếu không bật `cluster.enabled: true` hoặc chưa đăng ký các fleet node.

Đã được đối chiếu với `apps/omnitron/src/cluster/` và `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Để có phần giới thiệu trực quan về owner, guardian, cấu trúc liên kết node (topology) và các thuật ngữ trong Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Hai vai trò, hai lớp {#two-roles-two-layers}

| Lớp | Khái niệm | Service id |
| --- | --------- | ---------- |
| Cluster | Leader / follower giữa một tập hợp nhỏ các daemon | `OmnitronCluster` |
| Fleet | Danh mục node, các thao tác fleet liên node | `OmnitronFleet`, `OmnitronNodes` |
| State sync | Nhân bản theo lô từ daemon sang daemon | `OmnitronSync` |

Một daemon ở `role: master` đóng vai trò là control plane. Một daemon ở `role: slave` chạy độc lập và đồng bộ ngược về master thông qua `OmnitronSync`. Cơ chế điều phối cluster tùy chọn sẽ quan sát bên đang giữ lease cơ sở dữ liệu hiện tại qua `OmnitronCluster`; nó không tự động chuyển giao quyền sở hữu ứng dụng.

## Khi nào dùng thành phần nào {#when-to-use-what}

| Mô hình triển khai | Thành phần sử dụng |
| ------------------- | ------------------- |
| Một máy đơn, không cần HA | Không dùng cả hai — mặc định `role: master`, không có cluster |
| Nhiều máy, không cần khái niệm leader (mỗi daemon độc lập) | Fleet — đăng ký các node, truy vấn xuyên suốt giữa chúng |
| Nhiều controller cần quan sát quyền hạn dùng chung | Điều phối bằng PostgreSQL lease tùy chọn; các tác động bên ngoài vẫn yêu cầu cơ chế rào chắn phía bên nhận (recipient fencing) |
| Đa vùng với các edge tự chủ đồng bộ về một master trung tâm | Fleet + mô hình vai trò master-slave (không cần cluster) |

## Điều phối lấy PostgreSQL làm nguồn thẩm quyền {#postgresql-authoritative-coordination}

`LeaderElection` hiện sử dụng provider tùy chọn `@omnitron-dev/titan-database/coordination`. Một hàng trong `titan_database_leases` lưu danh tính controller, một giá trị incarnation mới cho mỗi vòng đời tiến trình, một epoch dạng thập phân bền vững và thời điểm hết hạn được đo bởi PostgreSQL. Migration `016_cluster_lease` tạo bảng này thông qua lớp facade migration của Omnitron. Provider không tự tạo bảng khi khởi động.

Cơ chế này thay thế cho phần cài đặt bầu chọn ngang hàng (peer-election) trước đây. `requestVote` và `leaderHeartbeat` không còn là phương thức RPC nữa. Một bên gọi từ xa không thể tự tuyên bố mình là leader, thay đổi term hay chặn các cuộc bầu chọn. Tất cả các phương thức RPC cluster còn lại đều yêu cầu quyền hạn đã được xác thực.

Việc giành quyền (acquisition) và gia hạn (renewal) được commit đồng bộ. Các bên tranh quyền được tuần tự hóa thông qua cùng một hàng trong cơ sở dữ liệu; việc giải phóng lease vẫn giữ nguyên epoch thay vì xóa nó. Một bên sở hữu mới sẽ nhận được epoch cao hơn. Một quyền cấp phát đã hết hạn không thể được gia hạn, và bên sở hữu cũ không thể giải phóng lease của bên kế nhiệm. Chuỗi thập phân giúp bảo toàn các giá trị epoch vượt quá phạm vi số nguyên an toàn của JavaScript.

PostgreSQL cung cấp cơ chế [chèn dữ liệu có xử lý xung đột](https://www.postgresql.org/docs/current/sql-insert.html), [khóa theo hàng](https://www.postgresql.org/docs/current/explicit-locking.html) và [đồng hồ cơ sở dữ liệu](https://www.postgresql.org/docs/current/functions-datetime.html). Tất cả các bên tranh quyền phải dùng chung một cơ sở dữ liệu có quyền ghi. Chính sách phục hồi/chuyển đổi dự phòng (recovery/failover) của cơ sở dữ liệu đó phải bảo toàn các epoch đã commit. Đây là cơ chế điều phối dựa trên cơ sở dữ liệu, không phải một quorum Raft độc lập hay một nhật ký lệnh Omnitron được nhân bản.

### Thẩm quyền và rào chắn tác động {#authority-and-effect-fencing}

Một worker chỉ chấp nhận thao tác dừng stack được quản lý sau khi xác minh chữ ký Ed25519 của controller và đọc lease hiện tại trên PostgreSQL primary có quyền ghi. Kế hoạch đã ký (signed plan) ràng buộc cluster và node đã đăng ký tham gia, project và stack nguồn, owner revision, các thế hệ ứng dụng (application generations), các container ID bất biến và thời điểm hết hạn. Worker ghi nhớ epoch cao nhất đã chấp nhận trong trạng thái bền vững của mình. Nó kiểm tra lại thẩm quyền giữa các bước tắt ứng dụng, thu hồi hạ tầng và xóa container. Việc mất lease có thể khiến quá trình dừng bị dở dang một phần. Hãy kiểm tra kết quả trên từng node và lấy kế hoạch mới từ leader hiện tại trước khi tiếp tục. Công việc đã được chấp nhận trước khi chuyển giao vẫn có thể hoàn tất. Một node không thể liên lạc sẽ giữ trạng thái chưa xác nhận.

Hãy dùng `PostgresLeaseStore.withLease` cho các tác động nằm trong cùng một giao dịch PostgreSQL. Giao thức phía bên nhận (recipient protocol) hỗ trợ `stack.stop` và `stack.resume-installed`. Quá trình phục hồi gắn kết lần dừng node gần nhất, các thế hệ ứng dụng, bản phát hành được giữ lại (retained release), cấu hình khởi chạy và vị trí đặt (placement) vào một thao tác đã ký mới. Mỗi node kiểm tra lease đang hoạt động trước khi mở owner của mình và trước khi điều phối từng lượt khởi chạy. Một lượt khởi chạy đã được chấp nhận có thể hoàn tất xuyên qua quá trình chuyển giao quyền leader. Các lượt khởi chạy sau đó yêu cầu phải có thẩm quyền hiện hành. Một kế hoạch phục hồi có cửa sổ chấp nhận trong năm phút. Các lượt triển khai mới và việc cấp phát hạ tầng cần các recipient adapter riêng biệt. Xem [Khởi chạy lại các ứng dụng đã cài đặt](./projects.md#resume-installed-applications). Quá trình failover có trạng thái (stateful failover) còn cần thêm cơ chế rào chắn được thực thi bởi dịch vụ dữ liệu. Xem [các cổng kiểm soát phát hành](./release-readiness.md).

Controller giới hạn độ tươi mới cục bộ (local freshness) tính từ thời điểm **trước** khi gửi yêu cầu tới cơ sở dữ liệu, sử dụng thời gian đơn điệu (monotonic time) và cơ chế bảo vệ hết hạn theo đồng hồ thực (wall-clock expiry guard) để phòng trường hợp máy chủ bị tạm ngưng (host suspension). Một phản hồi đến muộn không thể bắt đầu một vòng đời đầy đủ mới. Lỗi cơ sở dữ liệu, mất gia hạn hoặc hết hạn xác nhận sẽ khiến controller trở thành follower. Các yêu cầu đang chờ không thể phục hồi lại vai trò leader cho nó sau khi tắt hoặc sau khi người vận hành yêu cầu thoái vị (step-down).

### Đăng ký controller hoặc worker {#enroll-a-controller-or-worker}

Áp dụng migration `016_cluster_lease` của Omnitron vào cơ sở dữ liệu thẩm quyền dùng chung. Cấu hình môi trường dịch vụ daemon với `OMNITRON_CLUSTER_DATABASE_URL`. Cấp quyền `SELECT`, `INSERT` và `UPDATE` trên `titan_database_leases` cho các controller. Các worker chỉ cần quyền `SELECT`. Các kết nối từ xa yêu cầu `sslmode=verify-full`. Sử dụng chính sách failover cơ sở dữ liệu bảo toàn được các thao tác ghi lease đã xác nhận.

Thiết lập các trường sau trong tệp riêng tư `$OMNITRON_HOME/config.json` của instance. Sử dụng cùng một cluster ID cho tất cả các bên tham gia và một recipient ID duy nhất, ổn định cho mỗi bản cài đặt. Ghim `nodeId` tương ứng của từng đích trong cấu trúc liên kết stack của nó. Địa chỉ của một node có thể thay đổi độc lập với danh tính đã chấp nhận cấp phát.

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

Hai trường thời gian là tùy chọn. Mỗi lease phải bao phủ ít nhất ba chu kỳ heartbeat. Các controller cũng cần một danh tính fleet cục bộ để tham gia bầu chọn. Trạng thái đăng ký bền vững của một worker sẽ từ chối nếu thiếu cấu hình hoặc phát hiện danh tính khác khi khởi động lại. Các fleet thông thường chỉ có một controller có thể sử dụng chế độ tắt mặc định.

## Dịch vụ RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Phương thức | Quyền hạn | Tác động |
| ----------- | --------- | -------- |
| `getClusterState()` | viewer/operator/admin hoặc dịch vụ control-plane | Cơ chế điều phối, lý do thẩm quyền, epoch, leader được quan sát và độ tươi mới của lease |
| `stepDown()` | administrator | Tự hạ cấp cục bộ, giải phóng epoch hiện tại và đợi một chu kỳ lease trước khi tranh quyền lại |
| `isLeader()` | viewer/operator/admin hoặc dịch vụ control-plane | Controller này hiện có quyền cấp phát còn tươi mới đã được xác nhận hay không |

```bash
omnitron cluster status
omnitron cluster step-down
```

Trạng thái bao gồm `coordination: 'postgres-lease'`, `authority`, `reason`, `leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` và các thao tác phía bên nhận được backend này hỗ trợ trong `fencedOperations`. Sử dụng `omnitron --json cluster status` trong tự động hóa. `participant` phân biệt giữa controller, worker đã đăng ký và daemon độc lập. Các worker báo cáo danh tính đã đăng ký của mình. Một peer cũ không có dịch vụ chẩn đoán sẽ trả về trạng thái tham gia không xác định và mã thoát CLI khác không. Bước kiểm tra trước khi phục hồi (recovery preflight) kiểm tra riêng các năng lực của owner tiến trình và bằng chứng được lưu giữ. `term` là một chuỗi epoch thập phân, hoặc `null` khi chưa quan sát thấy thẩm quyền nào. Một quan sát đã hết hạn sẽ không có `leaderId`. Trường `votedFor` trước đây đã bị loại bỏ. CLI báo cáo cùng thông tin thẩm quyền và các lý do được trả về cho phần chẩn đoán node của Console.

Nếu không thể xác nhận việc giải phóng lease, thao tác step-down sẽ báo lỗi; controller cục bộ vẫn giữ trạng thái bị hạ cấp và lease trong cơ sở dữ liệu sẽ hết hạn như bình thường. Nó không bao giờ khẳng định rằng một controller khác đã tiếp quản. Quá trình tắt tiến trình cũng vô hiệu hóa các kết quả giành quyền/gia hạn đang chờ xử lý trước khi giải phóng thẩm quyền.

### Ranh giới nâng cấp {#upgrade-boundary}

Hãy chuẩn bị bước mở rộng schema bổ sung (additive schema expansion) và lưu giữ một bản tạo phẩm rollback đã xác minh trước khi thay thế backend. Các tiến trình master/slave hiện có không cần bật điều phối cluster. Không trộn lẫn các controller dùng peer-election cũ và các controller dùng lease trong cùng một control plane đang bật: hãy tắt cơ chế bầu chọn cũ trên tất cả các bên tham gia trước khi đưa vào chế độ điều phối mới. Riêng thay đổi này không chuyển giao các workload đang chạy và cũng không chứng minh rằng việc failover có trạng thái là an toàn.

## Đồng bộ cấu hình — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon tạo một trình theo dõi mã băm cấu hình (configuration hash tracker) khi quá trình khởi động cluster thành công trên một controller. Trình theo dõi này cung cấp các hàm trợ giúp so sánh và đồng bộ hóa. Việc tự động phân phối các tệp ecosystem giữa các controller không được gắn vào quá trình khởi động daemon. Hãy cấp phát độc lập các khai báo đã được rà soát trên từng controller.

## Dịch vụ RPC `OmnitronFleet` — danh mục node {#omnitronfleet-rpc-service--node-inventory}

Khác biệt với cluster. Một fleet là bất kỳ tập hợp các node nào đã đăng ký; chúng không cần bầu chọn leader.

| Phương thức | Quyền hạn | Tác động |
| ----------- | --------- | -------- |
| `listNodes()` | viewer | Tất cả các fleet node đã đăng ký |
| `getNode({nodeId})` | viewer | Một node theo id |
| `getSummary()` | viewer | Trạng thái sức khỏe tổng hợp, số lượng |
| `registerNode(registration)` | operator | Thêm một node vào fleet |
| `removeNode({nodeId})` | operator | Xóa node |
| `setRole({nodeId, role})` | operator | Nâng cấp / hạ cấp vai trò |
| `drainNode({nodeId})` | operator | Đặt lệnh tạm giữ phân bổ lên endpoint (`{ success, drainRevision }`); các tiến trình đang chạy vẫn tiếp tục hoạt động |
| `resumeNode({nodeId, drainRevision})` | operator | Gỡ lệnh tạm giữ phân bổ khi heartbeat của node còn mới (`<= 30s`) và `drainRevision` khớp |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Gỡ lệnh tạm giữ phân bổ trên một node ngoại tuyến và đánh dấu node đó ở trạng thái offline |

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

`FleetSummary` cũng báo cáo `drainingNodes` bên cạnh số lượng online/offline. Thao tác drain đặt một lệnh tạm giữ tiếp nhận (admission hold) lên đúng endpoint đó (`host` không phân biệt chữ hoa/thường + `port`) để các lượt phân bổ mới bỏ qua nó trong khi các workload đang chạy vẫn trực tuyến cho đến khi được di chuyển hoặc dừng một cách tường minh.

### Khả năng sống của fleet {#fleet-liveness}

Bộ lập lịch master cập nhật hàng đã đăng ký của chính nó theo chu kỳ kiểm tra sức khỏe đã cấu hình. Trạng thái sức khỏe và khả năng kết nối từ xa đến từ các lượt kiểm tra đối với những node đã đăng ký và các quan sát mesh đã được xác thực. Một bên gọi không thể cập nhật trạng thái hoạt động (liveness) của một node bất kỳ chỉ bằng cách cung cấp ID của node đó.

Ngưỡng phát hiện ngoại tuyến của fleet được điều khiển bởi `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` (mặc định `90_000 ms`).

## `OmnitronNodes` — quản lý node mở rộng {#omnitronnodes--extended-node-management}

Dịch vụ fleet nắm giữ sổ đăng ký trực tiếp (live registry); `OmnitronNodes` nắm giữ **danh mục đã đăng ký** (các node đã khai báo, thông tin xác thực SSH, lịch sử sức khỏe). Chúng có phần giao thoa nhưng phục vụ các mục đích khác nhau.

Các nhóm phương thức chính:

- **Danh mục (Inventory)**: `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode`.
- **Kết nối (Connectivity)**: `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck`.
- **Lịch sử (History)**: `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Cấu hình kiểm tra (Check config)**: `getCheckConfig`, `setCheckConfig` (thời gian chờ ping/SSH/omnitron).

### Thanh thời gian hoạt động (Uptime bars) {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` trả về lịch sử sức khỏe được gom nhóm thành các phân đoạn thời gian. Ứng dụng web sử dụng dữ liệu này để hiển thị các thanh mức độ sẵn sàng màu xanh lá/vàng/đỏ.

| Tham số | Giá trị mặc định (phương thức RPC) |
| ------- | ---------------------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 phút mỗi bucket) |

Mỗi bucket báo cáo tỷ lệ uptime của ping / omnitron dưới dạng phần trăm từ `0.0–1.0`. (Worker giám sát sức khỏe của daemon lưu giữ cửa sổ thời gian dài hơn — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — nhưng các thông số đó chi phối việc lưu trữ dữ liệu kiểm tra, không phải cửa sổ mặc định của phương thức này.)

## Đồng bộ trạng thái — dịch vụ `OmnitronSync` {#state-sync--omnitronsync-service}

Cơ chế sao chép master-slave. Các slave thu thập cục bộ các metric, log, trace và sự kiện cảnh báo. Master kéo các batch qua kết nối Netron đã xác thực mỗi 15 giây, nạp (ingest) chúng, rồi xác nhận các ID đã được chấp nhận, trùng lặp hoặc bị loại bỏ rõ ràng. Các mục thất bại vẫn ở trạng thái chờ xử lý.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `drainBuffer({limit?})` | Phía slave: kéo dữ liệu đang chờ mà không cần đợi đồng bộ định kỳ |
| `ackDrained({ids, receipt?})` | Giải phóng các ID một cách nguyên tử và ghi nhận kết quả đã commit, đã loại bỏ hoặc chưa xác minh |
| `getSyncStatus()` | Số byte/độ tuổi hàng đợi đo được, lịch sử biên nhận bền vững, tiến trình liên tục và các mất mát đã ghi nhận |

Đối với lịch sử được lưu giữ, hãy sử dụng `readUnverifiedMetrics` và `acknowledgeReconciliation`
thông qua [đối soát trên controller](#reconcile-historical-metric-receipts).
Các phương thức chỉ dành cho máy `issueAlertDrill` và `inspectAlertDrill` cung cấp
phía worker của [diễn tập gửi cảnh báo](./observability.md#alert-drill).

### Thông tin xác thực kết nối {#connection-credentials}

Đối với các node đã đăng ký, controller luôn mở một SSH tunnel Xec tới daemon và chỉ xuất trình bearer token của mình cho trình lắng nghe loopback dạng số. Riêng một cổng TCP công khai có thể truy cập được chỉ cho phép thực hiện kiểm tra liveness. Mesh dialer tích hợp sẵn tạo một thông tin xác thực `service_role` có thời hạn năm phút cho mỗi node. Nó gia hạn thông tin xác thực đó trên cùng peer Netron trước khi hết hạn 30 giây, hợp nhất các lời gọi đồng thời và các lượt đọc heartbeat. SSH tunnel và các tác vụ đang chạy vẫn được giữ nguyên. Node kiểm tra độc lập danh tính đã ký và thời hạn của nó trên mỗi lần gọi.

Quá trình gia hạn thông tin xác thực có thời hạn tối đa mười giây. Lỗi gia hạn sẽ ngăn việc gửi tác vụ đang chờ và kết nối lại bằng một thông tin xác thực mới; nó không phát lại một thao tác thay đổi trạng thái (mutation) của ứng dụng. Chữ ký bị từ chối sẽ xóa secret ký của node đã lưu cache, trong khi lỗi hết thời gian truyền tải không quy kết rằng secret bị sai. Trạng thái mesh công khai `credentialExpiresAt`, `credentialRefreshedAt` và `lastCredentialError`, không kèm dữ liệu nhạy cảm của thông tin xác thực. CLI và Console phân biệt rõ giữa một danh tính đã hết hạn và một kết nối đã xác thực hoạt động bình thường.

Hãy cập nhật master trước các node khi áp dụng thời hạn token theo từng lần gọi: các master cũ hơn không thể gia hạn danh tính của một peer đã được tiếp nhận. Một dialer tùy chỉnh có thể cung cấp `refreshCredential` và `expiresAt`; các thông tin xác thực không thể gia hạn yêu cầu tạo kết nối mới sau khi hết hạn. Một kết nối thuần túy chưa xác thực có thể kiểm tra liveness nhưng không thể sao chép dữ liệu.

Xác thực mesh yêu cầu daemon từ xa phải xác nhận một thực thể (principal) `service_role` với thời hạn hữu hạn. Một lệnh ping chứng minh khả năng kết nối tới được. Việc đọc phiên bản phát hành để tiếp nhận (admission), thăm dò outbox và gửi lệnh đều yêu cầu peer đã xác thực. Nhiều ID node đã đăng ký cùng trỏ tới một địa chỉ daemon sẽ khiến địa chỉ đó không khả dụng để điều khiển cho đến khi việc đăng ký trở nên rõ ràng, không nhập nhằng.

Việc triển khai stack sử dụng cùng host daemon, cổng và ID node tùy chọn đã đăng ký giống như mesh. Lỗi registry hoặc trust-store sẽ dừng quá trình triển khai trước khi gửi lệnh qua SSH.

Đối với SSH bootstrap, hãy so sánh dấu vân tay (fingerprint) của host quan sát được với một bản sao đáng tin cậy độc lập trước khi phê duyệt. Tự động hóa sử dụng pin đã đăng ký khớp chính xác với host, cổng SSH và người dùng. Nếu không có pin, Xec yêu cầu một mục khớp sẵn có trong tệp `known_hosts` của tài khoản controller. Một máy mới cần có quyết định tin cậy rõ ràng trước khi có thể nhận thông tin xác thực. [Kiểm tra và phê duyệt host key.](./terminal.md#verify-the-host-before-connecting)

### Cấu hình đồng bộ — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Được thiết kế cho sao chép **nhất quán cuối cùng (eventually consistent)**:
- Các slave đệm (buffer) những danh mục dữ liệu đã bật trong SQLite WAL cục bộ với `synchronous=FULL`. Hạn mức byte được cấu hình có thể đẩy bỏ các mục chưa gửi cũ nhất; các mất mát này được ghi nhận lại.
- Việc kéo dữ liệu từ master tiếp tục sau khi kết nối lại và xác thực thành công; các mục thất bại vẫn được giữ trong bộ đệm.
- Thử kết nối lại sử dụng cơ chế exponential backoff; các tiến trình ứng dụng tiếp tục chạy độc lập.
- Các batch có tính lũy đẳng (idempotent) — an toàn khi thử lại.
- Giải quyết xung đột: timestamp của master thắng đối với cấu hình; dữ liệu của slave là dạng chỉ nối thêm (append-only).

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
giữ lại dữ liệu tối đa theo hạn mức bộ đệm đã cấu hình. Khi master hoạt động trở lại, dữ liệu đang chờ
sẽ được rút dần trong các lượt quét tiếp theo; trạng thái cũng lưu giữ bằng chứng về mọi mất mát nếu có.

### Đọc tách biệt trạng thái kết nối, tồn đọng và phân phối {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` và phần chi tiết node trên Console sử dụng cùng một cách diễn giải
thông qua entry point an toàn cho trình duyệt `@omnitron-dev/omnitron/sync-reading`:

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

Một kênh RPC đang kết nối chứng minh khả năng liên lạc, không chứng minh được việc sao chép dữ liệu. Cần có trạng thái mới
trước khi master báo cáo tiến trình. Hàng đợi trống là đã rút hết (`drained`); một xác nhận
gần đây cùng hàng đợi còn mới là đang theo kịp (`keeping up`). Dữ liệu chờ đã cũ là đang bắt kịp (`catching up`),
và hàng đợi không có xác nhận gần đây là bị tụt lại (`behind`). Thời lượng được đo
trên node nguồn để độ lệch đồng hồ giữa các host không tạo ra độ trễ giả.

Các node mới báo cáo chính xác số byte payload UTF-8. `bufferSize` bao gồm các payload đang chờ;
`retainedBufferSize` cũng bao gồm cả các mục đã giải phóng đang chờ hết thời hạn lưu giữ. Không giá trị nào
là kích thước hệ thống tệp của SQLite, các chỉ mục hay WAL của nó. Một singleton được duy trì bởi
các trigger giao dịch cộng với thao tác tìm kiếm theo chỉ mục sẽ cung cấp trạng thái mà không cần quét
toàn bộ hàng đợi ở mỗi lần thăm dò. Các schema cũ sử dụng cơ chế dự phòng đo đạc trực tiếp.

Đối tượng tùy chọn `evidence` tồn tại qua việc thay thế daemon và quá trình lưu giữ thông thường:

| Trường | Ý nghĩa |
| ------ | ------- |
| `epoch`, `since`, `firstTrackedId` | Phạm vi của lịch sử được ghi nhận; không suy ra bảo đảm nào cho dữ liệu trước đó |
| `producedThrough` | Số thứ tự cục bộ cao nhất được tạo trong bộ đệm này |
| `releasedThrough` | Chuỗi thứ tự liên tục không còn ở trạng thái chờ; có thể bao gồm các mục bị loại bỏ hoặc bị đẩy bỏ |
| `committedThrough` | Chuỗi biên nhận payload bền vững liên tục tính từ `firstTrackedId`; dừng lại tại mục đang chờ, chưa xác minh hoặc bị mất |
| `committedRows` | Các mục đã được xác nhận bởi lần commit cơ sở dữ liệu ban đầu hoặc quá trình đối soát gắn với payload sau đó |
| `discardedRows` | Các mục bị từ chối vĩnh viễn được giải phóng sau khi đã ghi nhận việc từ chối |
| `unverifiedRows` | Các mục đã giải phóng nhưng không có bằng chứng payload bền vững |
| `evictedRows` | Các mục chưa gửi bị xóa do giới hạn bộ đệm cục bộ |
| `lastCommittedAt`, `lastLossAt` | Các timestamp được lưu trữ bền vững cho các lần commit đã xác nhận và mất mát đã biết |
| `reconciliation` | Các giá trị `verifiedRows`, `restoredRows`, `lastReconciledAt` về sau và phạm vi bằng chứng (`master` hoặc `source`) |

Số lượng `unverifiedRows` bằng 0 bao phủ epoch được ghi nhận này tính từ `firstTrackedId`.
Các hàng cũ hơn trong bộ đệm có thể có `syncOutcome = NULL` vì bộ tiếp nhận của chúng có trước khi
cơ chế hạch toán biên nhận ra đời. Sự vắng mặt đó không khẳng định là đã lưu bền vững hay đã mất;
chúng nằm ngoài ranh giới đối soát này và không được chứng nhận một cách âm thầm.

Các trường số thứ tự này là chuỗi, giúp bảo toàn độ chính xác của số nguyên. Ranh giới
nằm trước mục được theo dõi đầu tiên có nghĩa là chưa có biên nhận liên tục nào được chứng minh.
Các bộ đếm áp dụng cho epoch theo dõi đã nêu. Các mất mát vẫn hiển thị ngay cả khi
hàng đợi trở nên trống; một lần khởi động lại hoặc lượt dọn theo thời hạn lưu giữ không được phép xóa chúng.

Master lưu trữ bền vững kết quả của mỗi biên nhận trong cùng một giao dịch với dữ liệu của nó.
Một phản hồi bị mất và một batch được gửi lại vẫn giữ nguyên kết quả đó: một mục đã bị loại bỏ trước đó không bao giờ
biến thành bản trùng lặp đã commit. Nếu việc ghi nhận loại bỏ thất bại, nguồn sẽ giữ
mục đó ở trạng thái chờ. Bắt đầu từ migration `015_persistent_metrics`, các metric được
ghi thông qua adapter PostgreSQL của Titan trong cùng giao dịch đó. Do đó, các biên nhận thành công
chứng minh rằng cả payload lẫn mục sổ cái của nó đều đã được commit. Timestamp đo lường
gốc và node nguồn đã xác thực đều được bảo toàn.

Trên các slave daemon đã cập nhật, adapter SQLite của Titan ghi lịch sử biểu đồ và
outbox sao chép trong cùng một giao dịch. Nếu ghi outbox thất bại, cả hai đều được rollback;
các lần thử lại với cùng sample ID không đưa thêm bản trùng lặp vào hàng đợi. Cơ chế này thay thế
watermark thăm dò vốn có thể bỏ sót các mẫu đến muộn. Việc dọn lưu giữ biểu đồ không bao giờ xóa
các mục outbox chưa được gửi.

Các `unverifiedRows` trong lịch sử không tự động được nâng cấp trạng thái khi nâng cấp phiên bản. Một đích đến
trong bộ nhớ kiểu cũ có thể đã nhận giá trị mà không lưu bền vững các mẫu gốc của chúng.
Các node cũ hơn có thể nhận các biên nhận bền vững mới ngay lập tức, nhưng cần được cập nhật backend của chính chúng
để có được outbox cục bộ nguyên tử. Giới hạn bộ đệm và các bộ đếm mất mát đã biết
vẫn tiếp tục được áp dụng; xem [chẩn đoán lưu trữ bền vững metric](./observability.md#metric-persistence-and-confirmation).

### Đối soát các biên nhận metric trong lịch sử {#reconcile-historical-metric-receipts}

Sử dụng `omnitron --json node reconcile <node>` để kiểm tra các mục metric đã giải phóng nhưng vẫn được lưu giữ.
Thêm `--restore` khi có chủ đích sửa chữa phần lịch sử đã xác định.
Các trang được giới hạn theo số mục và số byte, cố định epoch/ranh giới nguồn, và trả về
một con trỏ keyset. Quá trình thu thập và sao chép thông thường vẫn tiếp tục độc lập.

Một mẫu chỉ khớp khi tên metric, ứng dụng, node nguồn, nhãn,
timestamp gốc và giá trị của nó đều khớp. Các biểu đồ đã lấy mẫu lại (resampled) không phải là mẫu nguồn chính xác.
Việc tái sử dụng một danh tính với nội dung khác sẽ làm giao dịch thất bại. Lịch sử bị thiếu
được khôi phục bằng cùng danh tính mẫu ổn định và adapter PostgreSQL của Titan như
khi nạp dữ liệu thông thường. Việc khôi phục một điểm cũ không thay thế giá trị gauge mới nhất.

Nhật ký `sync_reconciliations` của master ghi lại một bằng chứng `present` hoặc `restored` mới,
mã băm payload, danh tính mẫu, epoch nguồn, kết quả sổ cái ban đầu,
ID biên nhận và thời gian xác minh. Các mẫu đã khôi phục, bằng chứng và bộ đếm tổng hợp
được commit cùng nhau. Khẳng định `sync_ingested` ban đầu vẫn được giữ nguyên: một lần sửa chữa hôm nay
không chứng minh rằng bộ tiếp nhận cũ đã commit dữ liệu tại thời điểm gửi ban đầu của nó.

Ở phía nguồn, bằng chứng phải khớp với payload bất biến và epoch vẫn còn được lưu giữ.
Nhật ký của nó, việc giảm `unverifiedRows` và tăng `committedRows`
được commit trong một giao dịch SQLite WAL/FULL duy nhất. Việc xác nhận sẽ giữ chỗ
trình ghi SQLite trước khi đọc snapshot nguồn, nhờ vậy luồng nạp trực tiếp đồng thời
không thể làm mất hiệu lực việc nâng cấp từ đọc sang ghi bị trì hoãn. Giá trị `syncOutcome` và `syncedAt` gốc
không thay đổi. Các trang bị lặp lại và phản hồi bị mất không thể đếm hoặc khôi phục một mục
hai lần. Hãy thử lại cùng con trỏ đó sau khi gặp lỗi; không cần đặt lại hàng đợi hay khôi phục cơ sở dữ liệu.
Các danh mục khác, payload đã bị tỉa bớt, các mục bị từ chối, nội dung xung đột
và một epoch khác không thể được chứng nhận bởi luồng khôi phục metric này.

Nhật ký tùy chọn này có lịch sử `sync_reconciliation_migrations` có checksum riêng,
sử dụng trình chạy migration công khai của Omnitron thông qua Titan/Kysera. Nó thêm
hai bảng và giữ nguyên core registry. Một worker đã được rà soát xây dựng từ
cùng mã nguồn có thể đối soát một node cũ hơn song song với daemon đang chạy của nó, mà không
làm thay đổi quyền sở hữu ứng dụng hay các service unit. Hãy ghim và xác minh worker, sử dụng
các dependency gốc hiện có của node, và thử mở lại cơ sở dữ liệu của nó bằng
runtime cũ hơn trước. CLI thông thường sử dụng RPC và không bao giờ ngầm cài đặt worker.

Thao tác khôi phục tuân thủ `monitoring.metrics.historyMaxAge`; dữ liệu đã commit nhưng bị thiếu
sau thời hạn lưu giữ sẽ không được âm thầm khôi phục lại. Một bằng chứng ghi nhận một lần commit trong quá khứ, không phải
là cam kết lưu giữ payload vô thời hạn hay tính khả dụng của bản sao/bản sao lưu. Các nhật ký bằng chứng lưu giữ
mã băm và danh tính độc lập với thời hạn lưu giữ biểu đồ và hàng đợi, không lưu toàn bộ
payload. Chừng nào vẫn còn bất kỳ khoảng trống lịch sử chưa được giải quyết hoặc mất mát đã ghi nhận nào,
ranh giới liên tục sẽ mang tính thận trọng và có thể giữ nguyên tại ranh giới trước đó của nó. Nó
chỉ tiến vượt qua vùng không chắc chắn đó khi tất cả các khoảng trống đã được xử lý xong và không còn mất mát đã biết nào.
CLI và Console phân biệt số lượng đã xác minh/đã khôi phục với lịch sử chưa được giải quyết;
một nhật ký bằng chứng không đọc được vẫn là một lỗi chẩn đoán tường minh.

### Lịch sử trước khi có biên nhận bàn giao {#history-before-delivery-receipts}

Dữ liệu trước `firstTrackedId` không có bằng chứng bàn giao bền vững ban đầu. Lệnh `node reconcile` thông thường cố ý chỉ hoạt động trong ranh giới đã được theo dõi. Một cuộc kiểm tra lịch sử lưu giữ riêng biệt có thể xác định những gì hiện đang tồn tại mà không ghi đè các tuyên bố ban đầu hay đẩy lùi ranh giới đó về trước.

Hãy tuân theo thứ tự sau khi khôi phục lịch sử cũ:

1. Bảo toàn các bản chụp nhanh SQLite nhất quán trên các nút gốc của chúng trước khi chính sách lưu giữ hàng đợi xóa thêm bằng chứng. Kiểm kê các bản chụp nhanh cũ hơn và các bản sao lưu PostgreSQL; loại trừ các cơ sở dữ liệu kiểm định và các bản ghi kiểm thử nhanh tổng hợp.
2. Xác minh các danh tính nguồn chồng lấn dựa trên toàn bộ nội dung của chúng. Hợp nhất các bản chụp nhanh lặp lại theo chuỗi bộ đệm gốc hoặc UUID nhật ký. Ghi lại hàm băm của tệp nguồn, mốc thời gian chính xác, số lượng hàng và mọi khoảng chuỗi bị thiếu.
3. Kiểm tra các trang có giới hạn so với đích. Một chỉ số phải khớp với tên, giá trị, dấu thời gian và các nhãn đã chuẩn hóa ban đầu của nó. Một gauge được lấy mẫu lại không phải là phép đo gốc. Các nhật ký SQLite cũ lưu giữ ở độ chính xác mili-giây thay vì chuỗi micro-giây đã truyền: hãy so sánh ở độ chính xác được lưu giữ, bao gồm tất cả các trường có cấu trúc và số lượng bản ghi bằng nhau.
4. Chỉ khôi phục các bản ghi đủ điều kiện bị thiếu. `reconcileHistoryPage` sử dụng bộ điều hợp giao dịch PostgreSQL của Titan; tải trọng, bằng chứng trang và bộ đếm tiến trình được commit cùng nhau với các thiết lập PostgreSQL bền vững. Giữ cho lớp truyền tải đã xác thực, runtime gốc và hạn mức bộ nhớ/trang được khai báo tường minh trong worker bảo trì đã được rà soát. Daemon không bao giờ cài đặt hoặc thực thi một tác vụ như vậy một cách ngầm định.
5. Lặp lại quá trình so sánh nội dung chỉ đọc sau khi khôi phục. Bảo toàn các bản chụp nhanh và báo cáo kiểm tra, bao gồm mọi khoảng chưa được giải quyết hoặc giới hạn về độ chính xác.

Các tệp thô có thể cung cấp thêm những sự kiện không có trong các bản chụp nhanh cơ sở dữ liệu. Hãy bảo toàn các tệp gốc trên máy chủ của chúng, bao gồm một phạm vi byte cố định đối với các tệp đang hoạt động. Chỉ nhập các bản ghi có dấu thời gian tuyệt đối đáng tin cậy và danh tính sự kiện rõ ràng. Kiểm tra cả toàn bộ nội dung có cấu trúc lẫn thời gian và thông điệp của sự kiện hiện có trước khi chèn: sự không khớp về siêu dữ liệu là một trường hợp chưa được giải quyết tường minh, chứ không phải sự cho phép để thêm bản sao hoặc ghi đè hàng cũ. Lưu trữ riêng các dòng không có ngày tháng và các bản ghi nhiều dòng chưa hoàn chỉnh; số lượng dòng vật lý không đồng nghĩa với số lượng sự kiện bị mất.

Sự xung đột về thời gian/thông điệp chỉ có thể được giải quyết bằng thêm bằng chứng danh tính. Ví dụ: hai bản ghi vòng đời liền kề có thể mang các giá trị `workerId` khác nhau trong cùng một mili-giây. Hãy so sánh các dòng gốc, hàm băm của chúng và tất cả các trường đã lưu trữ trước khi coi chúng là hai sự kiện riêng biệt. Chỉ riêng một giá trị siêu dữ liệu khác nhau không đủ để kết luận sự kiện đó bị thiếu hay chính sự kiện đó đã được biến đổi.

Ghi lại một đợt khôi phục đã được rà soát dưới dạng một `HistoryManifest` mới với `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (từ `historyGapDigest`), `evidenceDigest` và một `explanation` ngắn gọn. Tham chiếu phải khớp với một nguồn đã được xác minh trên cùng nút và cùng danh mục, với số lượng khoảng trống dương đã biết bằng đúng số lượng dự kiến của nguồn mới. Bản kê khai gốc và các bằng chứng trang vẫn giữ nguyên không đổi. Số lượng không xác định, dấu vân tay bị thay đổi, các đợt khôi phục cạnh tranh nhau và các bản ghi đã hết hạn không thể khép lại một khoảng trống. Chỉ giao dịch cuối cùng với đầy đủ mọi hàng dự kiến và chuỗi băm chính xác mới công bố bằng chứng khôi phục riêng biệt. Đây là các thao tác bảo trì đã qua rà soát, không phải một RPC mới chấp nhận các cờ giải quyết tùy ý.

`sync_history_sources` lưu trữ các bản kê khai bất biến và tiến trình; `sync_history_pages` lưu trữ các hàm băm trang theo thứ tự và kết quả commit. Lịch sử di trú có tổng kiểm tra riêng của chúng sử dụng trình chạy Omnitron/Titan/Kysera. Các trang tạo thành một chuỗi băm mà giá trị băm cuối cùng và tổng số hàng của nó phải khớp với bản kê khai nguồn. Một phản hồi bị thất lạc có thể phát lại cùng một trang; dữ liệu bị thay đổi, chuỗi bị đứt gãy hoặc danh tính xung đột sẽ làm giao dịch thất bại. Một lần nhập dữ liệu dở dang vẫn được đánh dấu tường minh là dở dang. Quá trình thu nạp thông thường, các gauge trực tiếp, bộ đếm nguồn và quyền sở hữu ứng dụng không bị ảnh hưởng.

Kiểm tra độ phủ bằng lệnh `omnitron node check <node>` hoặc mở rộng mục **History before receipts · coverage and gaps** trong phần chẩn đoán nút của Console. Cả hai đều đọc cùng một DTO `history`: mốc thời gian nguồn, số hàng đã kiểm tra/dự kiến, số lượng hiện có/đã khôi phục, thời gian xác minh, độ chính xác dấu thời gian được lưu giữ và các khoảng trống tường minh. Một khoảng trống đã khôi phục sẽ hiển thị phần giải thích, thời gian xác minh và ID nguồn riêng biệt dưới mục `resolved`; các khoảng trống chưa được giải quyết vẫn tiếp tục hiển thị. Một phạm vi nguồn đã được xác minh không chứng thực cho lịch sử trước đó. Số lượng hàng bị thiếu chưa xác định vẫn giữ nguyên trạng thái chưa xác định; một hàng đợi trống không thể biến con số đó thành không.

Tuân thủ chính sách lưu giữ đã cấu hình trong quá trình sửa chữa. Quá trình khôi phục chỉ số sẽ từ chối các điểm dữ liệu vượt quá ngưỡng lịch sử của nó. Các nhật ký bị thiếu nằm ngoài ngưỡng nhật ký đã chọn được tính là `expiredRows` và vẫn nằm lại trong các kho lưu trữ nguồn được bảo toàn; chúng không được chèn lại chỉ để rồi lại bị cắt tỉa. Các bằng chứng commit mô tả một cuộc kiểm tra tại một thời điểm cụ thể, chứ không phải việc lưu giữ vĩnh viễn mọi tải trọng. Các bản sao lưu cơ sở dữ liệu có thể chứng minh độc lập các UUID nhật ký hiện có cùng toàn bộ nội dung của chúng mà không cần tạo bản sao thứ hai trong bảng đang hoạt động.

### Các gói nút native có thể tái tạo {#reproducible-native-node-bundles}

Chuẩn bị các bản cập nhật daemon native song song bên cạnh phiên bản đang chạy. Một gói có bao gồm `package-lock.json` sẽ được cài đặt bằng `npm ci --omit=dev`; trình cài đặt từ chối mọi thay đổi đối với tệp lock đó trước khi công bố thư mục ứng viên. Các gói cũ hơn không có tệp lock vẫn giữ nguyên luồng cài đặt của chúng, nhưng các phiên bản phụ thuộc bắc cầu của chúng không được đóng băng. Hãy đính kèm và xác thực tệp lock khi chuẩn bị một đợt triển khai đồng bộ có thể lặp lại trên toàn đội máy.

Quá trình cài đặt và kích hoạt được tách biệt nhau. Quá trình cài đặt xác minh hàm băm của tệp lưu trữ, cài đặt vào một thư mục ngang hàng mới, thực thi CLI của nó và ghi lại cây phụ thuộc kết quả. Việc tái sử dụng phiên bản đó sẽ xác minh toàn bộ biên nhận cài đặt của nó. Quá trình này không sửa chữa tại chỗ một bản phát hành đang chạy. Các phụ thuộc native phải được biên dịch và kiểm thử theo hệ điều hành, kiến trúc và Node runtime của máy đích; một runtime đóng băng trên macOS không phải là một gói dành cho Linux.

Một daemon vẫn đang sở hữu các tiến trình ứng dụng cần được khởi động lại có kiểm soát để thực hiện cập nhật toàn bộ nút. Trước tiên, hãy ghi nhận chính xác danh mục các ứng dụng đang chạy và đã dừng, chính sách khởi động của dự án, phiên bản framework hiện tại, đơn vị dịch vụ, trạng thái riêng tư và hàng đợi nhân bản. Mỗi ứng dụng phải khai báo xem các phụ thuộc của nó là độc lập hay cung cấp một hợp đồng liên kết framework có thể đảo ngược. Xác minh cả liên kết ứng viên lẫn việc khôi phục liên kết trước đó trên các bản sao cô lập trước khi bảo trì. Bảo toàn các bản phát hành ứng dụng, thông tin xác thực và dữ liệu trong quá trình quay lui; không bao giờ khôi phục một cơ sở dữ liệu nhân bản cũ đè lên các mục đã thu thập sau bản sao lưu.

Trước khi kích hoạt, Omnitron đọc các khai báo khởi động trên đĩa của những ứng dụng trực tuyến trước đó bằng trình đọc cô lập của bản ứng viên, tệp thực thi Node đang phục vụ, các tham số preload, thư mục làm việc và môi trường riêng tư. Một lần đọc thất bại sẽ từ chối quá trình chuyển đổi trước khi bất kỳ tiến trình nào bị dừng hoặc phụ thuộc nào bị liên kết lại; CLI và Console đều nhận được cùng một lỗi nâng cấp. Môi trường này ở lại trên nút và không được ghi vào danh mục kiểm kê hay biên nhận khôi phục. Các đường dẫn khởi động giống nhau chỉ được kiểm tra một lần, các ứng dụng ngoại tuyến không được nhập, và các ứng dụng cổ điển vẫn được bảo đảm bởi các hợp đồng liên kết và kiểm tra sức khỏe của chúng. Quá trình đọc có tổng thời hạn là hai phút. Bước này xác thực trình nạp dựa trên các liên kết ứng dụng hiện tại; nó không thay thế việc kiểm thử các liên kết ứng viên trên các bản sao cô lập.

Việc đọc khai báo không nhập toàn bộ mọi mô-đun worker. Trước khi chuyển đổi một runtime ứng dụng cô lập hoặc được ghim phiên bản, hãy xác minh toàn bộ đồ thị phụ thuộc npm vật lý cũng như các hàm băm gói và các addon native của nó. Một phụ thuộc được khai báo là `process`, `buffer` hoặc `events` là một gói npm ngay cả khi Node có mô-đun tích hợp sẵn trùng tên; một bản kê khai thay thế bằng mô-đun tích hợp sẵn có thể vượt qua bước kiểm tra hàm băm nhưng lại thất bại khi gặp một câu lệnh import như `process/`. Hãy lưu giữ trình xác minh và bản chụp nhanh phụ thuộc của từng lượt đăng ký cùng với các tạo phẩm của nó, và từ chối các bản chụp nhanh không đầy đủ trước khi dừng ứng dụng.

Cập nhật từng nút một. Xác minh trạng thái sức khỏe, xác thực RPC và tiến trình nhân bản của mọi ứng dụng đã chạy trước đó trước khi chuyển sang nút tiếp theo. Chỉ riêng việc daemon đang chạy không đáp ứng đủ bước kiểm tra này. [Quy trình chuyển giao backend](./backend-handoff.md) chỉ khả dụng sau một quá trình chuyển đổi chủ sở hữu thường trú được chuẩn bị riêng; một bản nâng cấp gói thông thường không âm thầm thay đổi quyền sở hữu tiến trình hay tài khoản hệ thống.

### Nâng cấp cuốn chiếu và thay thế cơ sở dữ liệu {#rolling-upgrades-and-database-replacement}

Nâng cấp máy chủ chính và các nút một cách độc lập. Các máy chủ chính mới đính kèm một biên nhận có phiên bản gồm `committedIds` và `discardedIds`; các nút cũ sẽ bỏ qua trường bổ sung này. Các nút mới vẫn chấp nhận các xác nhận cũ và ghi nhận chúng ở trạng thái chưa xác minh. Một worker chỉ đẩy dữ liệu tới bộ thu tùy chỉnh cần phải hỗ trợ cơ chế kéo có xác thực trước khi nâng cấp bộ điều khiển của nó. Hãy kiểm tra trạng thái mesh mới và biên nhận mới trước khi tiếp tục đợt triển khai.

Các ID đang chờ hiện có vẫn giữ nguyên không đổi trong quá trình di trú SQLite. Các mục mới được nối thêm sẽ sử dụng một epoch bộ đệm ngẫu nhiên bền vững và số thứ tự trên đường truyền. Do đó, một cơ sở dữ liệu cục bộ mới không thể xung đột với các ID của cơ sở dữ liệu trước đó trong sổ cái của máy chủ chính. Biên nhận từ một epoch khác sẽ bị từ chối. Việc khôi phục một bản chụp nhanh cơ sở dữ liệu không tương đương với việc tạo một cơ sở dữ liệu mới: hãy khôi phục toàn bộ trạng thái của nó cùng nhau và điều phối việc phát lại với máy chủ chính. Không sao chép bảng hoặc đặt lại chuỗi theo cách thủ công.

Bằng chứng SQLite sử dụng trình chạy di trú công khai của Omnitron, được hậu thuẫn bởi Titan và Kysera. Các thay đổi lược đồ và lịch sử di trú được commit cùng nhau. Quá trình di trú mang tính bổ sung và không có cơ chế quay lui tự động mang tính phá hủy. Các máy chủ chính cũ hơn có thể xác nhận các lô từ nút mới, nhưng biên nhận của chúng vẫn ở trạng thái chưa xác minh. Sau khi một nút bắt đầu phát ra các ID có gắn epoch, việc hạ cấp tệp nhị phân của nó đòi hỏi một kế hoạch tương thích tường minh: một trình tạo cũ hơn sẽ quay lại dùng ID dạng số và có thể gửi lại một mục đang chờ dưới một khóa sổ cái khác. Các bước kiểm tra tương thích backend bao quát cả sổ đăng ký di trú của máy chủ chính và nút cục bộ. Bản di trú máy chủ chính `014_replication_receipts` đánh dấu các kết quả lịch sử là chưa xác minh vì không thể suy luận một cách đáng tin cậy các lần loại bỏ trước đây. Sổ cái khử trùng lặp có một cửa sổ lưu giữ; nó không phải là một kho lưu trữ exactly-once vô hạn.

## Triển khai cập nhật hệ thống Linux {#linux-system-delivery}

Một máy chủ Linux đã đăng ký có thể nhận operator đủ điều kiện và kế hoạch máy chủ (host plan) trong khi các dịch vụ hiện tại vẫn tiếp tục chạy. Hãy coi việc phân phối (delivery) và kích hoạt (activation) là hai bước phê duyệt riêng biệt. Sử dụng tài khoản quản trị viên và lưu giữ các inbox ID, mã băm manifest và bản đánh giá (review) gốc cho từng máy chủ.

| Giai đoạn | Lệnh | Bằng chứng cần lưu giữ |
| --- | --- | --- |
| Xác định máy chủ | `omnitron fleet rollout delivery-recipient <node>` | Thông tin đăng ký quản trị đã ghim. Lệnh này đọc bản ghi trên controller mà không liên hệ với node. |
| Tiếp nhận gói lưu trữ receiver | `omnitron fleet rollout import-receiver-catalog <directory>` | Bản đánh giá catalog cục bộ của gói lưu trữ gốc và bằng chứng kiểm định độc lập. |
| Gắn kết receiver | `omnitron fleet rollout import-receiver <binding>` | Inbox ID cục bộ và manifest cho máy nhận đã chọn. |
| Cài đặt receiver | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` trả về một digest. `install` và `inspect` yêu cầu digest đó cùng manifest gốc. Việc cài đặt giữ nguyên lựa chọn runtime hiện tại. |
| Nhập operator hoặc kế hoạch | `omnitron fleet rollout delivery-import <binding>` | Một inbox cục bộ và manifest riêng biệt cho mỗi lần phân phối. |
| Phân phối các đầu vào | `omnitron fleet rollout delivery <operation> <inboxId>` | Lưu giữ recipient digest từ `review`. Sử dụng nó cho `operator` hoặc `plan`, cũng như cho `inbox-status` hoặc `inspect` sau này. |
| Đánh giá việc chuyển đổi | `omnitron fleet rollout system-transition prepare <inboxId>` | Sử dụng inbox **plan**, manifest của nó, bản đánh giá máy nhận và phiên bản lựa chọn native. Kiểm tra các stack, số lượng ứng dụng và container trả về trước khi phê duyệt. |
| Quan sát chuyển đổi trực tiếp | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | Kiểm tra các bản xem trước runtime được lưu giữ hoặc tiếp tục quan sát sau khi mất kết nối SSH/controller mà không dừng workload hay chạy lại `apply`. |

Đây là các tên lệnh. Hãy dùng `--help` của CLI đã ghim để xem các đầu vào bắt buộc. Chỉ `apply` của bước chuyển đổi mới có thể yêu cầu thực hiện chuyển đổi đã đánh giá. Cả `apply` và `recover` đều yêu cầu digest chuẩn bị ban đầu trong `--review`, bên cạnh recipient digest trong `--recipient-review`.

Đối với việc thay thế nguội trực tiếp không cần giám sát (A→C) cho cả ba vai trò trên Linux systemd (bao gồm systemd 249, sử dụng các tham số `systemd-run` nguyên văn), hãy dùng `xec update deploy <policy>` hoặc `xec update host-auto <policy>` khi ứng viên C công bố `directPairRestartProtocol: 1` (đã được kiểm định trên Node `22.23.4` hoặc `24.10.0` với hai biên nhận bản dựng native liên tiếp `[A, C]`, diễn tập rollback tự động sau 3 lần kiểm tra không đạt sức khỏe trong ít nhất 30 giây). Sử dụng `xec host-client` để tạo trình khởi chạy `0700` hạ quyền root qua `runuser` cho CLI đã chọn của tài khoản dịch vụ.

**Nếu bị mất phản hồi**, hãy giữ nguyên inbox đó. Đối với cài đặt receiver, hãy dùng `receiver inspect`. Đối với phân phối thụ động, hãy so sánh `delivery inbox-status` với `delivery inspect`. Đối với chuyển đổi hệ thống, hãy kiểm tra `system-transition status` / `observe` cùng các biên nhận thực thể (instance) và operator gốc trước khi cân nhắc khôi phục. Việc gửi thêm một yêu cầu apply khác có thể làm gián đoạn quá trình chuyển đổi đang diễn ra.

### Nơi máy chủ tiếp quản {#linux-host-operations}

Trên máy nhận, `omnitron service system-delivery` kiểm tra endpoint, tài khoản và thực thể vật lý đã đăng ký trước khi nhận tệp. `omnitron service system-preview` đọc cả hai bản xem trước runtime được lưu giữ dưới tài khoản dịch vụ, và `omnitron service system-transition` (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`) giám sát quá trình chuyển đổi cặp systemd đã được đánh giá. Quá trình đối soát phía máy chủ có thể kiểm tra một thao tác bị gián đoạn. Khởi động tiến (forward boot) sau khi thay thế từ bên ngoài yêu cầu một digest `review-forward` riêng biệt. `omnitron service system-transition-worker` là một worker ẩn được khởi chạy bởi cơ chế chuyển đổi. Không gọi lệnh này thủ công.

Xem [hướng dẫn nâng cấp máy chủ 0.4.46](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md), [hướng dẫn triển khai](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md) và [hướng dẫn dung lượng cluster](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md) để biết các đầu vào kiểm định, điều kiện tiếp nhận, chính sách dung lượng replica và quy trình khôi phục.

### Dung lượng cluster và tiếp nhận cuốn chiếu {#cluster-capacity-and-rolling-admission}

Khai báo trường tùy chọn `capacity` (`StackCapacity`) trên một stack trong `omnitron.config.ts` để tính toán số replica cần thiết (`serving + reserveNodes` từ số kết nối đỉnh, số yêu cầu mỗi giây ở mức đỉnh và khoảng dự phòng headroom) cùng chi phí máy chủ tối thiểu tùy chọn. Các đợt triển khai cluster cuốn chiếu (rolling) sẽ tự động tạm dừng nếu còn ít hơn `required - 1` máy chủ sẵn sàng khác (với các quan sát cũ `<= 30s`), ưu tiên migration owner trước rồi đến các slot đã được xác nhận là trống hoặc đã dừng, và ghim việc phân bổ cơ sở dữ liệu Redis trên toàn stack trước khi chọn từng node. Kiểm tra và chuẩn bị các bổ sung bằng lệnh `omnitron topology capacity <project> <stack> [--draft]`.

## Mô hình đa vùng {#multi-region-patterns}

Sử dụng một cluster ID và cơ sở dữ liệu thẩm quyền riêng biệt cho mỗi vùng (region) độc lập. Một control plane duy nhất xuyên vùng đòi hỏi mọi thành phần tham gia phải kết nối được tới cùng một primary có quyền ghi trong phạm vi ngân sách lease của nó. Các node được quản trị độc lập có thể sử dụng danh mục fleet và cơ chế sao chép (replication) mà không cần tham gia vào một cluster.

## Mất kết nối và chuyển đổi dự phòng cơ sở dữ liệu {#connectivity-loss-and-database-failover}

Một controller bị phân mảnh sẽ mất thẩm quyền khả dụng khi việc gia hạn thất bại hoặc thời hạn cục bộ trôi qua. Một worker không thể đọc từ primary có thẩm quyền sẽ từ chối hiệu lực dừng (stop effect) mới. Một standby có thể đọc không thể ủy quyền cho lệnh dừng. Sau khi khôi phục cơ sở dữ liệu, hãy so sánh lịch sử lease đã khôi phục với các epoch đã được máy nhận chấp nhận. Một epoch cũ hơn hoặc một incarnation xung đột tại cùng một epoch đòi hỏi phải đối soát. Hãy giữ nguyên các application owner hiện tại và kiểm tra các biên nhận của node trước khi thử lại một thao tác bị dở dang.

## Vận hành {#operations}

| Mục tiêu | Lệnh |
| ---- | ------- |
| Kiểm tra trạng thái cluster | `omnitron cluster status` |
| Nhường quyền lãnh đạo hiện tại (quản trị viên) | `omnitron cluster step-down` |
| Đăng ký một node | `omnitron node add --name N --host H ...` |
| Kiểm tra tất cả các node | `omnitron node check` |
| Liệt kê thành viên fleet và trạng thái giữ | `omnitron fleet list` |
| Đặt trạng thái giữ phân bổ (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Khôi phục thành viên đã drain | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Giải phóng thành viên ngoại tuyến đã drain (quản trị) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Kết nối từng node | `omnitron node check <id>` |
| Diễn tập gửi cảnh báo | `omnitron node alert-drill <node> [--reconnect]` |
| Đối soát chỉ số worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Trạng thái fleet | `omnitron fleet status` |
| Sức khỏe fleet | `omnitron fleet health` |
| Chỉ số fleet | `omnitron fleet metrics` |

## Các phản mẫu cần tránh {#anti-patterns}

- **Coi một leader đã quan sát được là thẩm quyền cho một hiệu lực sau đó.** Phải yêu cầu epoch hiện tại tại giao dịch cơ sở dữ liệu hoặc tại máy nhận từ xa.
- **Sử dụng các cơ sở dữ liệu độc lập cho các controller trong cùng một không gian tên điều phối.** Tất cả các ứng viên phải dùng chung một cơ sở dữ liệu thẩm quyền có quyền ghi mà quá trình khôi phục của nó bảo toàn được các epoch.
- **Trộn lẫn cơ chế bỏ phiếu ngang hàng cũ với lease PostgreSQL.** Hãy chuyển đổi tất cả các thành phần tham gia đã bật thông qua một kế hoạch đã được đánh giá trước khi tiếp nhận công việc điều phối.
- **Xóa các hàng lease đã hết hạn.** Việc này làm đặt lại các epoch rào chắn (fencing epoch); hãy giải phóng quyền sở hữu mà không xóa lịch sử của nó.
- **Chờ pool/lock không giới hạn.** Hãy cấu hình thời hạn lấy kết nối từ pool hữu hạn; các thao tác lease vốn đã giới hạn câu lệnh SQL và thời gian chờ khóa.
- **Coi `OmnitronSync` là RPC độ trễ thấp.** Đây là cơ chế sao chép theo lô với chu kỳ kéo từ master danh định là 15 giây. Để điều phối thời gian thực giữa các daemon, hãy dùng RPC trực tiếp tới dịch vụ liên quan.
- **Chỉnh sửa `data/daemon-state.db` của slave và kỳ vọng thay đổi sẽ lan truyền.** Các slave nằm ở tuyến dưới của cấu hình master. Mọi chỉnh sửa sẽ bị ghi đè ở lần đồng bộ tiếp theo.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md#cluster-subsystem) — vị trí của cluster trong hệ thống
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronFleet`, `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — các trường cấu hình cluster
