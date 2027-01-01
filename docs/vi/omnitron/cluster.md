---
sidebar_position: 9
id: "vi/omnitron/cluster"
slug: "/vi/docs/omnitron/cluster"
title: "Cụm (Cluster) + Fleet"
description: "Omnitron đa node — bầu chọn leader, sao chép trạng thái, vận hành fleet."
locale: "vi"
canonicalId: "omnitron/cluster"
canonicalSha256: "791bfb0bd6b2294b"
---

# Cụm (Cluster) + Fleet {#cluster-fleet}

Khi bạn chạy Omnitron trên nhiều hơn một node, có hai hệ thống con điều phối chúng: **cluster** (bầu chọn leader, tính nhất quán của control-plane) và **fleet** (danh mục kiểm kê node, truy vấn liên node).

Trang này trình bày cả hai. Người vận hành đơn node có thể bỏ qua — không thành phần nào trong số này chạy nếu không bật `cluster.enabled: true` hoặc chưa đăng ký các node fleet.

Đã đối chiếu với `apps/omnitron/src/cluster/` và `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Để xem phần giới thiệu trực quan về owner, guardian, cấu trúc liên kết (topology) node và các thuật ngữ trên Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Hai vai trò, hai tầng {#two-roles-two-layers}

| Tầng | Khái niệm | ID dịch vụ |
| ----- | ------- | ---------- |
| Cluster | Leader / follower trong một nhóm nhỏ các daemon | `OmnitronCluster` |
| Fleet | Danh mục node, các thao tác fleet liên node | `OmnitronFleet`, `OmnitronNodes` |
| Đồng bộ trạng thái | Sao chép theo lô giữa daemon với daemon | `OmnitronSync` |

Daemon ở chế độ `role: master` đóng vai trò là control plane. Daemon ở chế độ `role: slave` chạy độc lập và đồng bộ ngược về master thông qua `OmnitronSync`. Cơ chế điều phối cluster tùy chọn quan sát bên giữ lease cơ sở dữ liệu hiện tại qua `OmnitronCluster`; nó không tự động chuyển giao quyền sở hữu ứng dụng.

## Khi nào dùng gì {#when-to-use-what}

| Mô hình triển khai | Cách dùng |
| ----- | --- |
| Một máy đơn, không cần HA | Không dùng cả hai — mặc định `role: master`, không dùng cluster |
| Nhiều máy, không có khái niệm leader (mỗi daemon độc lập) | Fleet — đăng ký các node và truy vấn xuyên suốt chúng |
| Nhiều controller cần quan sát một thẩm quyền dùng chung | Điều phối lease PostgreSQL tùy chọn; các hiệu ứng bên ngoài vẫn yêu cầu fencing phía bên nhận |
| Đa vùng với các node biên tự trị đồng bộ về một master trung tâm | Fleet + mẫu vai trò master-slave (không cần cluster) |

## Điều phối lấy PostgreSQL làm thẩm quyền {#postgresql-authoritative-coordination}

`LeaderElection` hiện sử dụng provider tùy chọn `@omnitron-dev/titan-database/coordination`. Một hàng trong `titan_database_leases` ghi lại danh tính controller, một incarnation mới cho mỗi vòng đời tiến trình, một epoch thập phân bền vững và thời điểm hết hạn được đo bởi PostgreSQL. Migration `016_cluster_lease` tạo bảng này thông qua lớp facade migration của Omnitron. Provider không tự tạo bảng trong lúc khởi động.

Cơ chế này thay thế cách triển khai bầu chọn ngang hàng trước đây. `requestVote` và `leaderHeartbeat` không còn là các phương thức RPC nữa. Một bên gọi từ xa không thể tự tuyên bố mình là leader, thay đổi term hay chặn các cuộc bầu chọn. Tất cả các phương thức RPC cluster còn lại đều yêu cầu thẩm quyền đã được xác thực.

Việc chiếm giữ và gia hạn được commit đồng bộ. Các bên tranh chấp được tuần tự hóa thông qua cùng một hàng trong cơ sở dữ liệu; việc giải phóng lease vẫn giữ nguyên giá trị epoch thay vì xóa đi. Bên sở hữu mới sẽ nhận được một epoch cao hơn. Một quyền cấp đã hết hạn không thể được gia hạn, và bên sở hữu cũ không thể giải phóng lease của bên kế nhiệm. Chuỗi thập phân giúp bảo toàn các giá trị epoch vượt quá phạm vi số nguyên an toàn của JavaScript.

PostgreSQL cung cấp [thao tác chèn nhận biết xung đột](https://www.postgresql.org/docs/current/sql-insert.html), [khóa hàng](https://www.postgresql.org/docs/current/explicit-locking.html) và [đồng hồ cơ sở dữ liệu](https://www.postgresql.org/docs/current/functions-datetime.html). Tất cả các bên tranh chấp phải sử dụng cùng một cơ sở dữ liệu có quyền ghi. Chính sách khôi phục/chuyển đổi dự phòng (recovery/failover) của cơ sở dữ liệu đó phải bảo toàn các epoch đã commit. Đây là cơ chế điều phối dựa trên cơ sở dữ liệu, không phải một Raft quorum độc lập hay một nhật ký lệnh Omnitron được sao chép.

### Thẩm quyền và fencing hiệu ứng {#authority-and-effect-fencing}

Một worker chỉ chấp nhận thao tác dừng stack được quản lý sau khi xác minh chữ ký Ed25519 của controller và đọc lease hiện tại trên PostgreSQL primary có quyền ghi. Kế hoạch đã ký ràng buộc cluster và node đã đăng ký tham gia, project và stack nguồn, phiên bản owner, các thế hệ ứng dụng, các container ID bất biến và thời điểm hết hạn. Worker ghi nhớ epoch cao nhất đã được chấp nhận trong trạng thái bền vững của mình. Nó kiểm tra lại thẩm quyền giữa các bước tắt ứng dụng, thu hồi hạ tầng và gỡ bỏ container. Việc mất lease có thể để lại trạng thái dừng dang dở. Hãy kiểm tra kết quả trên từng node và lấy kế hoạch mới từ leader hiện tại trước khi tiếp tục. Công việc đã được chấp nhận trước khi chuyển giao vẫn có thể hoàn tất. Một node không thể liên lạc được sẽ giữ nguyên trạng thái chưa xác nhận.

Sử dụng `PostgresLeaseStore.withLease` cho các hiệu ứng bên trong cùng một giao dịch PostgreSQL. Giao thức bên nhận hỗ trợ `stack.stop` và `stack.resume-installed`. Quá trình khôi phục ràng buộc lần dừng node gần nhất, các thế hệ ứng dụng, bản phát hành được giữ lại, cấu hình khởi chạy và vị trí đặt (placement) vào một thao tác đã ký mới. Mỗi node kiểm tra lease đang hoạt động trước khi mở owner của mình và trước khi điều phối từng lượt khởi chạy. Một lượt khởi chạy đã được chấp nhận có thể hoàn tất xuyên qua quá trình chuyển giao quyền lãnh đạo. Các lượt khởi chạy sau đó yêu cầu thẩm quyền hiện hành. Một kế hoạch khôi phục có cửa sổ tiếp nhận (admission window) kéo dài năm phút. Các bản triển khai mới và việc cấp phát hạ tầng cần các adapter bên nhận riêng biệt. Xem [Tiếp tục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications). Chuyển đổi dự phòng có trạng thái (stateful failover) còn cần thêm cơ chế fence được thực thi bởi dịch vụ dữ liệu. Xem [các cổng phân phối](./release-readiness.md).

Controller giới hạn độ tươi mới cục bộ tính từ **trước** khi gửi yêu cầu đến cơ sở dữ liệu, sử dụng thời gian đơn điệu (monotonic time) và một cơ chế bảo vệ hết hạn theo đồng hồ thực (wall-clock) để đề phòng máy chủ bị tạm ngưng (suspend). Một phản hồi đến muộn không thể bắt đầu một vòng đời đầy đủ mới. Lỗi cơ sở dữ liệu, mất gia hạn hoặc hết hạn xác nhận sẽ khiến controller trở thành follower. Các yêu cầu đang chờ xử lý không thể khôi phục quyền cho nó sau khi tắt máy hoặc sau khi người vận hành yêu cầu thoái vị (step-down).

### Đăng ký controller hoặc worker {#enroll-a-controller-or-worker}

Áp dụng migration `016_cluster_lease` của Omnitron vào cơ sở dữ liệu thẩm quyền dùng chung. Cấu hình biến môi trường dịch vụ daemon với `OMNITRON_CLUSTER_DATABASE_URL`. Cấp cho các controller quyền `SELECT`, `INSERT` và `UPDATE` trên `titan_database_leases`. Các worker chỉ cần quyền `SELECT`. Các kết nối từ xa yêu cầu `sslmode=verify-full`. Sử dụng chính sách chuyển đổi dự phòng cơ sở dữ liệu giúp bảo toàn các thao tác ghi lease đã được xác nhận.

Thiết lập các trường sau trong tệp `$OMNITRON_HOME/config.json` riêng của instance. Sử dụng cùng một cluster ID cho tất cả các thành phần tham gia và một recipient ID ổn định, duy nhất cho mỗi bản cài đặt. Ghim `nodeId` tương ứng của từng đích trong cấu trúc liên kết (topology) stack của nó. Địa chỉ của một node có thể thay đổi độc lập với danh tính đã chấp nhận cấp phát.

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

Hai trường thời gian là tùy chọn. Mỗi lease phải bao phủ ít nhất ba khoảng thời gian heartbeat. Các controller cũng cần một danh tính fleet cục bộ để phục vụ bầu chọn. Quá trình đăng ký bền vững của worker sẽ từ chối cấu hình bị thiếu hoặc danh tính khác biệt khi khởi động lại. Các fleet thông thường chỉ có một controller có thể sử dụng chế độ tắt mặc định.

## Dịch vụ RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Phương thức | Quyền xác thực | Tác dụng |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin hoặc dịch vụ control-plane | Cơ chế điều phối, lý do thẩm quyền, epoch, leader quan sát được và độ tươi mới của lease |
| `stepDown()` | administrator | Hạ cấp cục bộ, giải phóng epoch này và chờ một khoảng thời gian lease trước khi cạnh tranh lại |
| `isLeader()` | viewer/operator/admin hoặc dịch vụ control-plane | Controller này hiện có đang nắm giữ quyền cấp mới đã được xác nhận hay không |

```bash
omnitron cluster status
omnitron cluster step-down
```

Trạng thái bao gồm `coordination: 'postgres-lease'`, `authority`, `reason`, `leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` và các thao tác bên nhận được backend này hỗ trợ trong `fencedOperations`. Sử dụng `omnitron --json cluster status` trong tự động hóa. `participant` phân biệt giữa controller, worker đã đăng ký và daemon độc lập. Các worker báo cáo danh tính đã đăng ký của chúng. Một peer cũ không có dịch vụ chẩn đoán sẽ trả về trạng thái tham gia không xác định và mã thoát CLI khác 0. Bước kiểm tra tiền điều kiện khôi phục (recovery preflight) kiểm tra riêng khả năng của process owner và bằng chứng được giữ lại. `term` là một chuỗi epoch thập phân, hoặc `null` khi chưa quan sát thấy thẩm quyền nào. Một quan sát đã hết hạn sẽ không có `leaderId`. Trường `votedFor` trước đây đã bị loại bỏ. CLI báo cáo cùng thông tin thẩm quyền và lý do được trả về cho phần chẩn đoán node của Console.

Nếu không thể xác nhận việc giải phóng lease, thao tác thoái vị sẽ báo lỗi; controller cục bộ vẫn bị hạ cấp và lease trong cơ sở dữ liệu sẽ hết hạn như bình thường. Nó không bao giờ khẳng định rằng một controller khác đã tiếp quản. Việc tắt tiến trình cũng làm mất hiệu lực các kết quả chiếm giữ/gia hạn đang chờ xử lý trước khi giải phóng thẩm quyền.

### Ranh giới nâng cấp {#upgrade-boundary}

Hãy chuẩn bị phần mở rộng schema bổ sung và giữ lại một bản tạo phẩm khôi phục (rollback artifact) đã được xác minh trước khi thay thế backend. Các tiến trình master/slave hiện có không cần bật điều phối cluster. Không trộn lẫn các controller dùng cơ chế bầu chọn ngang hàng cũ và các controller dùng lease trong cùng một control plane đang bật: hãy tắt cơ chế bầu chọn cũ trên tất cả các thành phần tham gia trước khi đưa chế độ điều phối mới vào hoạt động. Riêng thay đổi này không tự động chuyển giao các workload đang chạy cũng như không chứng minh rằng chuyển đổi dự phòng có trạng thái (stateful failover) là an toàn.

## Đồng bộ cấu hình — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon sẽ tạo một trình theo dõi mã băm cấu hình khi quá trình khởi động cluster thành công trên một controller. Trình theo dõi này cung cấp các hàm trợ giúp để so sánh và đồng bộ hóa. Việc phân phối tự động các tệp ecosystem giữa các controller không được gắn vào quá trình khởi động daemon. Hãy cấp phát độc lập các khai báo đã được rà soát trên từng controller.

## Dịch vụ RPC `OmnitronFleet` — danh mục node {#omnitronfleet-rpc-service--node-inventory}

Khác biệt với cluster. Fleet là bất kỳ tập hợp các node đã đăng ký nào; chúng không cần bầu chọn leader.

| Phương thức | Quyền xác thực | Tác dụng |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Tất cả các node fleet đã đăng ký |
| `getNode({nodeId})` | viewer | Một node theo id |
| `getSummary()` | viewer | Tình trạng tổng hợp, số lượng |
| `registerNode(registration)` | operator | Thêm một node vào fleet |
| `removeNode({nodeId})` | operator | Gỡ bỏ |
| `setRole({nodeId, role})` | operator | Thăng cấp / hạ cấp |
| `drainNode({nodeId})` | operator | Đặt lệnh tạm giữ tiếp nhận placement cho endpoint (`{ success, drainRevision }`); các tiến trình đang chạy vẫn hoạt động |
| `resumeNode({nodeId, drainRevision})` | operator | Gỡ bỏ lệnh tạm giữ placement khi heartbeat của node còn mới (`<= 30s`) và `drainRevision` khớp |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Gỡ bỏ lệnh tạm giữ placement trên một node đang ngoại tuyến và đánh dấu nó là ngoại tuyến |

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

`FleetSummary` cũng báo cáo `drainingNodes` bên cạnh số lượng trực tuyến/ngoại tuyến. Thao tác drain sẽ đặt lệnh tạm giữ tiếp nhận lên chính xác endpoint đó (`host` không phân biệt chữ hoa/thường + `port`) để các lần phân bổ (placement) mới bỏ qua nó trong khi các workload đang chạy vẫn tiếp tục trực tuyến cho đến khi được di chuyển hoặc dừng một cách tường minh.

### Trạng thái sống của fleet {#fleet-liveness}

Bộ lập lịch (scheduler) master tự cập nhật hàng đã đăng ký của chính nó theo khoảng thời gian kiểm tra tình trạng đã cấu hình. Tình trạng và khả năng kết nối từ xa đến từ các lượt kiểm tra đối với các node đã đăng ký và các quan sát mesh đã được xác thực. Một bên gọi không thể cập nhật trạng thái sống của một node bất kỳ chỉ bằng cách cung cấp ID của node đó.

Ngưỡng phát hiện ngoại tuyến của fleet được điều chỉnh bởi `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` (mặc định `90_000 ms`).

## `OmnitronNodes` — quản lý node mở rộng {#omnitronnodes--extended-node-management}

Dịch vụ fleet nắm giữ sổ đăng ký trực tiếp; `OmnitronNodes` nắm giữ **danh mục đã đăng ký** (các node được khai báo, thông tin xác thực SSH, lịch sử tình trạng). Chúng có phần giao nhau nhưng phục vụ các mục đích khác nhau.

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

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` trả về lịch sử tình trạng được gom nhóm theo các phân đoạn thời gian. Ứng dụng web sử dụng dữ liệu này cho các thanh mức độ sẵn sàng màu xanh lá/vàng/đỏ.

| Tham số | Mặc định (phương thức RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 phút mỗi phân đoạn) |

Mỗi phân đoạn báo cáo tỷ lệ thời gian hoạt động ping / omnitron dưới dạng phần trăm từ `0.0–1.0`. (Worker giám sát tình trạng của daemon lưu giữ một cửa sổ duy trì dài hơn — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — nhưng các tham số đó quản lý việc lưu trữ kết quả kiểm tra, không phải cửa sổ mặc định của phương thức này.)

## Đồng bộ trạng thái — dịch vụ `OmnitronSync` {#state-sync--omnitronsync-service}

Cơ chế sao chép master-slave. Các slave thu thập cục bộ các metric, log, trace và sự kiện cảnh báo. Master kéo theo từng lô qua kết nối Netron đã xác thực mỗi 15 giây, nạp (ingest) chúng, rồi xác nhận (acknowledge) các ID đã được chấp nhận, trùng lặp hoặc bị loại bỏ tường minh. Các mục thất bại vẫn ở trạng thái chờ xử lý.

| Phương thức | Tác dụng |
| ----------- | -------- |
| `drainBuffer({limit?})` | Phía slave: kéo dữ liệu đang chờ mà không cần đợi đồng bộ định kỳ |
| `ackDrained({ids, receipt?})` | Giải phóng nguyên tử các ID và ghi nhận kết quả đã commit, bị loại bỏ hoặc chưa được xác minh của chúng |
| `getSyncStatus()` | Số byte/tuổi hàng đợi đo được, lịch sử biên nhận bền vững, tiến độ liên tục và các tổn thất đã ghi nhận |

Đối với lịch sử còn lưu giữ, sử dụng `readUnverifiedMetrics` và `acknowledgeReconciliation` thông qua [đối soát trên controller](#reconcile-historical-metric-receipts). Các phương thức chỉ dành cho máy `issueAlertDrill` và `inspectAlertDrill` cung cấp phía worker cho [bài kiểm tra diễn tập gửi cảnh báo](./observability.md#alert-drill).

### Thông tin xác thực kết nối {#connection-credentials}

Đối với các node đã đăng ký, controller luôn mở một SSH tunnel của Xec tới daemon và chỉ gửi bearer token của mình tới trình lắng nghe loopback dạng số. Riêng một cổng TCP công khai có thể kết nối tới chỉ cho phép thăm dò trạng thái sống (liveness probe). Trình quay số mesh tích hợp sẵn cấp phát một thông tin xác thực `service_role` có thời hạn năm phút cho mỗi node. Nó gia hạn thông tin xác thực đó trên cùng một peer Netron 30 giây trước khi hết hạn, gộp chung các lời gọi đồng thời và các lượt đọc heartbeat. SSH tunnel và các tác vụ đang chạy vẫn được giữ nguyên. Node tự kiểm tra độc lập danh tính đã ký và thời hạn của nó trên mỗi lần gọi.

Việc gia hạn thông tin xác thực có thời hạn tối đa mười giây. Nếu thất bại, tác vụ đang chờ sẽ bị chặn không cho gửi đi và kết nối lại bằng một thông tin xác thực mới; nó không phát lại (replay) một thao tác thay đổi trạng thái của ứng dụng. Chữ ký bị từ chối sẽ xóa khóa bí mật ký của node đang lưu trong bộ nhớ đệm, trong khi hết thời gian chờ truyền tải không kết luận rằng khóa bí mật bị sai. Trạng thái mesh hiển thị `credentialExpiresAt`, `credentialRefreshedAt` và `lastCredentialError`, không kèm dữ liệu thông tin xác thực thô. CLI và Console phân biệt rõ giữa một danh tính đã hết hạn với một kết nối đã xác thực khỏe mạnh.

Hãy cập nhật master trước các node khi áp dụng thời hạn token theo từng lời gọi: các master cũ hơn không thể gia hạn danh tính của một peer đã được tiếp nhận. Một trình quay số tùy chỉnh có thể cung cấp `refreshCredential` và `expiresAt`; các thông tin xác thực không thể gia hạn đòi hỏi một kết nối mới sau khi hết hạn. Một kết nối thuần không xác thực có thể thăm dò trạng thái sống nhưng không thể thực hiện sao chép.

Xác thực mesh yêu cầu daemon từ xa xác nhận một chủ thể (principal) `service_role` có thời hạn hữu hạn. Một lệnh ping chứng minh khả năng kết nối tới được. Việc đọc phiên bản bản phát hành để xét tiếp nhận (admission), thăm dò (poll) outbox và phát lệnh đều yêu cầu peer đã xác thực. Nhiều node ID đã đăng ký cùng trỏ tới một địa chỉ daemon sẽ khiến địa chỉ đó không khả dụng để điều khiển cho đến khi việc đăng ký trở nên rõ ràng, không nhập nhằng.

Các lượt triển khai stack sử dụng cùng host daemon, cổng và node ID tùy chọn đã đăng ký như của mesh. Lỗi ở registry hoặc trust-store sẽ dừng việc triển khai trước khi gửi lệnh qua SSH.

Đối với khởi tạo SSH (SSH bootstrap), hãy đối chiếu dấu vân tay (fingerprint) của host quan sát được với một bản sao tin cậy độc lập trước khi phê duyệt. Tự động hóa sử dụng bản ghim (pin) đã đăng ký cho chính xác host, cổng SSH và người dùng đó. Nếu không có bản ghim, Xec yêu cầu phải có sẵn một mục khớp trong tệp `known_hosts` của tài khoản controller. Một máy mới cần có quyết định tin cậy tường minh trước khi có thể nhận thông tin xác thực. [Kiểm tra và phê duyệt host key.](./terminal.md#verify-the-host-before-connecting)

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
- Các slave đệm (buffer) các hạng mục dữ liệu đã bật vào SQLite WAL cục bộ với `synchronous=FULL`. Hạn mức dung lượng byte được cấu hình có thể đẩy bỏ các mục chưa gửi cũ nhất; các tổn thất này đều được ghi nhận.
- Quá trình kéo từ master sẽ tiếp tục sau khi kết nối lại và xác thực thành công; các mục thất bại vẫn nằm trong bộ đệm.
- Việc thử lại kết nối sử dụng thuật toán lùi theo hàm mũ (exponential backoff); các tiến trình ứng dụng vẫn tiếp tục chạy độc lập.
- Các lô mang tính lũy đẳng (idempotent) — an toàn khi thử lại.
- Giải quyết xung đột: dấu thời gian của master thắng đối với cấu hình; dữ liệu của slave chỉ cho phép nối thêm (append-only).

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

Nếu master ngoại tuyến, các ứng dụng trên slave vẫn tiếp tục hoạt động độc lập. Cơ chế sao chép lưu giữ dữ liệu tối đa theo hạn mức bộ đệm đã cấu hình. Khi master hoạt động trở lại, dữ liệu đang chờ sẽ được rút cạn dần qua các lượt quét tiếp theo; trạng thái cũng lưu giữ bằng chứng về mọi tổn thất nếu có.

### Đọc tách biệt kết nối, tồn đọng và chuyển phát {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` và trang chi tiết node trên Console sử dụng cùng một cách diễn giải thông qua điểm vào an toàn cho trình duyệt `@omnitron-dev/omnitron/sync-reading`:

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

Một kênh RPC đã kết nối chỉ chứng minh khả năng kết nối tới được, không chứng minh việc sao chép đang diễn ra. Cần có một trạng thái mới cập nhật trước khi master báo cáo tiến độ. Hàng đợi trống nghĩa là đã rút hết; một xác nhận gần đây kèm hàng đợi có tuổi thấp nghĩa là đang theo kịp. Dữ liệu chờ cũ nghĩa là đang bắt kịp dần, còn hàng đợi không có xác nhận gần đây nghĩa là đang bị tụt lại. Các khoảng thời gian được đo trực tiếp trên node nguồn để độ lệch đồng hồ giữa các host không tạo ra độ trễ giả.

Các node mới báo cáo chính xác số byte payload UTF-8. `bufferSize` bao gồm các payload đang chờ; `retainedBufferSize` còn bao gồm cả các mục đã giải phóng đang chờ hết hạn lưu giữ. Cả hai đều không phải là kích thước trên hệ thống tệp của SQLite, các chỉ mục hay WAL của nó. Một bản ghi đơn (singleton) được duy trì bởi các trigger giao dịch kết hợp với truy vấn tìm kiếm qua chỉ mục cung cấp trạng thái mà không cần quét toàn bộ hàng đợi ở mỗi lượt thăm dò. Các schema cũ sử dụng cơ chế dự phòng đo đạc trực tiếp.

Đối tượng `evidence` tùy chọn được bảo toàn qua các lần thay thế daemon và các đợt dọn dẹp lưu giữ thông thường:

| Trường | Ý nghĩa |
| ------ | ------- |
| `epoch`, `since`, `firstTrackedId` | Phạm vi của lịch sử được ghi nhận; không có đảm bảo nào được suy ra cho dữ liệu trước đó |
| `producedThrough` | Số thứ tự cục bộ cao nhất được sinh ra trong bộ đệm này |
| `releasedThrough` | Chuỗi thứ tự liên tiếp không còn ở trạng thái chờ; có thể bao gồm các mục bị loại bỏ hoặc bị đẩy bỏ |
| `committedThrough` | Các biên nhận payload bền vững liên tiếp tính từ `firstTrackedId`; dừng lại tại mục đang chờ, chưa được xác minh hoặc bị mất |
| `committedRows` | Các mục được xác nhận bởi một lần commit cơ sở dữ liệu ban đầu hoặc một lần đối soát gắn với payload về sau |
| `discardedRows` | Các mục bị từ chối vĩnh viễn và được giải phóng sau khi đã ghi nhận việc từ chối |
| `unverifiedRows` | Các mục đã giải phóng nhưng không có bằng chứng payload bền vững |
| `evictedRows` | Các mục chưa được gửi bị xóa do giới hạn bộ đệm cục bộ |
| `lastCommittedAt`, `lastLossAt` | Các dấu thời gian đã lưu bền vững cho các lần commit được xác nhận và các tổn thất đã biết |
| `reconciliation` | Các giá trị `verifiedRows`, `restoredRows`, `lastReconciledAt` về sau và phạm vi bằng chứng (`master` hoặc `source`) |

Giá trị `unverifiedRows` bằng 0 bao phủ kỷ nguyên (epoch) được ghi nhận này tính từ `firstTrackedId`. Các hàng cũ hơn trong bộ đệm có thể có `syncOutcome = NULL` vì phía nhận của chúng có từ trước khi có cơ chế hạch toán biên nhận. Sự thiếu vắng đó không khẳng định dữ liệu đã được lưu bền vững hay bị mất; chúng nằm ngoài ranh giới đối soát này và không được âm thầm chứng nhận.

Các trường số thứ tự này có kiểu chuỗi nhằm bảo toàn độ chính xác số nguyên. Ranh giới nằm trước mục được theo dõi đầu tiên có nghĩa là chưa có biên nhận liên tiếp nào được chứng minh. Các bộ đếm áp dụng cho kỷ nguyên theo dõi đã nêu. Tổn thất vẫn hiển thị ngay cả khi hàng đợi trở nên trống; việc khởi động lại hoặc một lượt dọn dẹp lưu giữ không được phép xóa chúng.

Master lưu bền vững kết quả của từng biên nhận trong cùng một giao dịch với dữ liệu của nó. Phản hồi bị mất và lô gửi lặp lại vẫn giữ nguyên kết quả đó: một mục đã bị loại bỏ trước đây không bao giờ trở thành một bản sao được commit. Nếu việc ghi nhận loại bỏ thất bại, nguồn sẽ giữ mục đó ở trạng thái chờ. Bắt đầu từ migration `015_persistent_metrics`, các metric được ghi thông qua adapter PostgreSQL của Titan trong cùng giao dịch đó. Do đó, các biên nhận thành công chứng minh cả payload lẫn mục sổ cái (ledger) của nó đều đã được commit. Dấu thời gian đo gốc và node nguồn đã xác thực được bảo toàn.

Trên các slave daemon đã được cập nhật, adapter SQLite của Titan ghi lịch sử biểu đồ và outbox sao chép trong cùng một giao dịch. Một lần ghi outbox thất bại sẽ hoàn tác (roll back) cả hai; các lần thử lại với cùng ID mẫu sẽ không đưa bản sao trùng vào hàng đợi. Cơ chế này thay thế cho mốc đánh dấu thăm dò (polling watermark) vốn có thể bỏ sót các mẫu đến trễ. Quá trình dọn dẹp lưu giữ biểu đồ không bao giờ xóa các mục outbox chưa được gửi.

Các `unverifiedRows` lịch sử không tự động được nâng cấp trạng thái khi nâng cấp phiên bản. Một đích nhận trong bộ nhớ (in-memory) cũ hơn có thể đã nhận các giá trị mà không lưu bền vững các mẫu gốc của chúng. Các node cũ hơn có thể nhận ngay các biên nhận bền vững mới, nhưng cần tự cập nhật backend của mình để có được outbox cục bộ nguyên tử. Giới hạn bộ đệm và các bộ đếm tổn thất đã biết vẫn tiếp tục được áp dụng; xem [chẩn đoán lưu trữ bền vững metric](./observability.md#metric-persistence-and-confirmation).

### Đối soát các biên nhận metric lịch sử {#reconcile-historical-metric-receipts}

Sử dụng `omnitron --json node reconcile <node>` để kiểm tra các mục metric đã giải phóng nhưng còn được lưu giữ. Thêm `--restore` khi có chủ đích khôi phục phần lịch sử đã xác định. Các trang được giới hạn theo số mục và số byte, cố định epoch/ranh giới nguồn, và trả về một con trỏ keyset. Quá trình thu thập và sao chép thông thường vẫn tiếp tục chạy độc lập.

Một mẫu chỉ khớp khi tên metric, ứng dụng, node nguồn, nhãn (label), dấu thời gian gốc và giá trị của nó đều khớp. Các biểu đồ đã lấy mẫu lại (resampled) không phải là các mẫu nguồn chính xác. Việc tái sử dụng một danh tính với nội dung khác sẽ làm giao dịch thất bại. Lịch sử bị thiếu được khôi phục bằng cùng danh tính mẫu ổn định và adapter PostgreSQL của Titan như quá trình nạp thông thường. Việc khôi phục một điểm dữ liệu cũ không thay thế giá trị gauge mới nhất.

Nhật ký `sync_reconciliations` của master ghi nhận một bằng chứng mới ở trạng thái `present` hoặc `restored`, mã băm payload, danh tính mẫu, epoch nguồn, kết quả sổ cái gốc, ID biên nhận và thời gian xác minh. Các mẫu được khôi phục, các bằng chứng và bộ đếm tổng hợp được commit cùng nhau. Khẳng định `sync_ingested` ban đầu vẫn được giữ nguyên: một lần sửa chữa ngày hôm nay không chứng minh rằng trình nhận cũ đã commit dữ liệu tại thời điểm gửi ban đầu.

Ở phía nguồn, bằng chứng phải khớp với payload bất biến còn lưu giữ và epoch tương ứng. Nhật ký của nó, việc giảm `unverifiedRows` và tăng `committedRows` được commit trong một giao dịch SQLite WAL/FULL duy nhất. Lệnh xác nhận giữ chỗ trình ghi (writer) SQLite trước khi đọc ảnh chụp (snapshot) nguồn, nhờ vậy luồng nạp trực tiếp đồng thời không thể làm mất hiệu lực của một lần nâng cấp từ đọc sang ghi bị trì hoãn. Giá trị `syncOutcome` và `syncedAt` ban đầu không thay đổi. Các trang lặp lại và phản hồi bị mất không thể đếm hoặc khôi phục một mục hai lần. Hãy thử lại cùng con trỏ đó sau khi thất bại; không cần đặt lại hàng đợi hay khôi phục cơ sở dữ liệu. Các hạng mục khác, payload đã bị cắt tỉa, mục bị từ chối, nội dung xung đột và epoch khác đều không thể được chứng nhận bởi luồng khôi phục metric này.

Nhật ký tùy chọn này có lịch sử `sync_reconciliation_migrations` kèm checksum riêng, sử dụng trình chạy migration công khai của Omnitron thông qua Titan/Kysera. Nó thêm hai bảng và giữ nguyên registry lõi. Một worker đã được rà soát được xây dựng từ cùng mã nguồn có thể đối soát một node cũ hơn song song với daemon đang chạy của nó, mà không làm thay đổi quyền sở hữu ứng dụng hay các service unit. Hãy ghim (pin) và xác minh worker, sử dụng các phụ thuộc native sẵn có của node, và kiểm thử việc mở lại cơ sở dữ liệu của nó bằng runtime cũ hơn trước. CLI thông thường sử dụng RPC và không bao giờ ngầm cài đặt worker.

Thao tác khôi phục tuân thủ `monitoring.metrics.historyMaxAge`; dữ liệu đã commit trước đây nhưng bị thiếu sau khi dọn dẹp lưu giữ sẽ không bị âm thầm hồi sinh. Một bằng chứng chỉ ghi nhận một lần commit trong quá khứ, không đồng nghĩa với việc lưu giữ payload vô thời hạn hay đảm bảo tính sẵn sàng của bản sao/bản sao lưu. Các nhật ký bằng chứng lưu giữ mã băm và danh tính độc lập với quá trình dọn dẹp lưu giữ biểu đồ và hàng đợi, không kèm payload đầy đủ. Trong khi vẫn còn bất kỳ khoảng trống lịch sử chưa được giải quyết hoặc tổn thất đã ghi nhận nào, ranh giới liên tiếp sẽ giữ thái độ bảo thủ và có thể dừng lại ở biên cũ. Nó chỉ tiến vượt qua vùng bất định đó khi mọi khoảng trống đã được xử lý xong và không còn tổn thất đã biết nào. CLI và Console phân biệt rõ số lượng đã xác minh/đã khôi phục với phần lịch sử chưa được giải quyết; một nhật ký bằng chứng không đọc được vẫn là một lỗi chẩn đoán tường minh.

### Lịch sử trước khi có biên nhận bàn giao {#history-before-delivery-receipts}

Dữ liệu trước `firstTrackedId` không có bằng chứng bàn giao bền vững ban đầu. Lệnh `node reconcile` thông thường cố ý giữ nguyên phạm vi bên trong ranh giới đã được theo dõi. Một quy trình kiểm toán lịch sử lưu trữ riêng biệt có thể xác lập những gì hiện đang tồn tại mà không viết lại các xác nhận ban đầu hay đẩy ranh giới đó lùi về sau.

Sử dụng thứ tự sau khi khôi phục lịch sử cũ:

1. Bảo toàn các snapshot SQLite nhất quán trên chính các node gốc của chúng trước khi cơ chế lưu giữ hàng đợi xóa thêm bằng chứng. Kiểm kê các snapshot cũ hơn và bản sao lưu PostgreSQL; loại trừ các cơ sở dữ liệu kiểm thử xác thực và các bản ghi smoke-test tổng hợp.
2. Xác minh danh tính các nguồn chồng lấn dựa trên toàn bộ nội dung của chúng. Hợp nhất các snapshot lặp lại theo chuỗi bộ đệm gốc hoặc log UUID. Ghi lại mã băm tệp nguồn, mốc thời gian chính xác, số lượng dòng và bất kỳ dải chuỗi nào bị thiếu.
3. Kiểm tra các trang có giới hạn đối chiếu với đích đến. Một metric phải khớp với tên, giá trị, dấu thời gian gốc và các nhãn đã chuẩn hóa của nó. Một gauge được lấy mẫu lại (resampled) không phải là phép đo gốc. Các bản ghi log SQLite cũ chỉ lưu giữ độ chính xác đến mili-giây thay vì chuỗi micro-giây đã truyền: hãy so sánh ở độ chính xác được lưu giữ đó, bao gồm toàn bộ các trường có cấu trúc và số lượng bản ghi bằng nhau.
4. Chỉ khôi phục các bản ghi đủ điều kiện đang bị thiếu. `reconcileHistoryPage` sử dụng bộ điều hợp giao dịch PostgreSQL của Titan; payload, bằng chứng trang và bộ đếm tiến trình được commit cùng nhau với các thiết lập PostgreSQL bền vững. Giữ rõ ràng giao thức truyền tải đã xác thực, runtime native và ngân sách bộ nhớ/trang trong worker bảo trì đã được rà soát. Daemon không bao giờ tự động cài đặt hay thực thi ngầm một worker như vậy.
5. Lặp lại phép so sánh nội dung chỉ đọc sau khi khôi phục. Bảo toàn các snapshot và báo cáo kiểm toán, bao gồm mọi dải dữ liệu chưa giải quyết được hoặc giới hạn về độ chính xác.

Các tệp thô có thể cung cấp thêm các sự kiện không có trong các snapshot cơ sở dữ liệu. Hãy bảo toàn các tệp gốc trên máy chủ của chúng, bao gồm một dải byte cố định đối với các tệp đang hoạt động. Chỉ nhập các bản ghi có dấu thời gian tuyệt đối đáng tin cậy và danh tính sự kiện không mơ hồ. Kiểm tra cả toàn bộ nội dung có cấu trúc lẫn thời gian và thông điệp của sự kiện hiện có trước khi chèn: sự không khớp về siêu dữ liệu (metadata) là một trường hợp chưa giải quyết tường minh, không phải lý do để thêm bản sao hoặc ghi đè dòng cũ. Giữ lưu trữ các dòng không có ngày tháng và các bản ghi nhiều dòng chưa hoàn chỉnh; số dòng vật lý không tương đương với số lượng sự kiện bị mất.

Xung đột về thời gian/thông điệp chỉ có thể được giải quyết khi có thêm bằng chứng về danh tính. Ví dụ, hai bản ghi vòng đời liền kề có thể chỉ định các giá trị `workerId` khác nhau tại cùng một mili-giây. Hãy so sánh các dòng gốc, mã băm của chúng và tất cả các trường đã lưu trữ trước khi xem chúng là hai sự kiện riêng biệt. Chỉ riêng một giá trị metadata khác biệt không đủ để kết luận sự kiện đó bị thiếu hay chính sự kiện đó đã bị biến đổi.

Ghi lại quá trình khôi phục đã được rà soát dưới dạng một `HistoryManifest` mới với `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (từ `historyGapDigest`), `evidenceDigest` và một `explanation` ngắn gọn. Tham chiếu phải khớp với một nguồn đã được xác minh trên cùng node và danh mục, với số lượng khoảng trống dương đã biết bằng với số lượng kỳ vọng của nguồn mới. Manifest gốc và các bằng chứng trang vẫn giữ nguyên không đổi. Các số lượng không xác định, dấu vân tay thay đổi, các bản khôi phục cạnh tranh nhau và các bản ghi đã hết hạn không thể đóng một khoảng trống. Chỉ giao dịch cuối cùng với đầy đủ mọi dòng kỳ vọng và chuỗi băm chính xác mới công bố bằng chứng khôi phục riêng biệt. Đây là các thao tác bảo trì có kiểm duyệt, không phải một RPC mới chấp nhận các cờ xử lý tùy ý.

`sync_history_sources` lưu trữ các manifest bất biến và tiến trình; `sync_history_pages` lưu trữ các mã băm trang theo thứ tự và kết quả commit. Lịch sử migration có kiểm tổng riêng của chúng sử dụng trình chạy Omnitron/Titan/Kysera. Các trang tạo thành một chuỗi băm có giá trị digest cuối cùng và tổng số dòng phải khớp với manifest nguồn. Một phản hồi bị thất lạc có thể phát lại cùng một trang; dữ liệu bị thay đổi, chuỗi bị đứt gãy hoặc danh tính xung đột sẽ làm giao dịch thất bại. Một lần nhập dữ liệu dang dở vẫn được đánh dấu rõ ràng là chưa hoàn chỉnh. Quá trình thu nạp thông thường, các gauge trực tiếp, bộ đếm nguồn và quyền sở hữu ứng dụng không bị ảnh hưởng.

Kiểm tra độ bao phủ bằng `omnitron node check <node>` hoặc mở rộng mục **History before receipts · coverage and gaps** trong phần chẩn đoán node của Console. Cả hai đều đọc cùng một `history` DTO: các mốc thời gian nguồn, số dòng đã kiểm tra/kỳ vọng, số lượng hiện có/đã khôi phục, thời gian xác minh, độ chính xác dấu thời gian được lưu giữ và các khoảng trống tường minh. Một khoảng trống đã được khôi phục sẽ hiển thị phần giải thích, thời gian xác minh và ID nguồn riêng biệt dưới mục `resolved`; các khoảng trống chưa được giải quyết vẫn tiếp tục hiển thị. Một dải nguồn đã xác minh không chứng thực cho lịch sử trước đó. Số lượng dòng bị thiếu không xác định sẽ vẫn giữ nguyên là không xác định; một hàng đợi trống không thể biến con số đó thành bằng không.

Tuân thủ chính sách lưu giữ đã cấu hình trong quá trình sửa chữa. Việc khôi phục metric sẽ từ chối các điểm vượt quá giới hạn lịch sử của nó. Các bản ghi log bị thiếu nằm ngoài giới hạn log đã chọn được tính là `expiredRows` và vẫn nằm trong các bản lưu trữ nguồn được bảo toàn; chúng không bị chèn lại chỉ để rồi lại bị cắt bỏ. Các bằng chứng commit mô tả một lần kiểm toán tại một thời điểm cụ thể, chứ không phải việc lưu giữ vĩnh viễn mọi payload. Các bản sao lưu cơ sở dữ liệu có thể chứng minh độc lập các log UUID hiện có và toàn bộ nội dung của chúng mà không tạo ra bản sao thứ hai trong bảng đang hoạt động.

### Các gói node native có thể tái tạo {#reproducible-native-node-bundles}

Chuẩn bị các bản cập nhật daemon native song song bên cạnh phiên bản đang chạy. Một gói bao gồm `package-lock.json` sẽ được cài đặt bằng `npm ci --omit=dev`; trình cài đặt từ chối mọi thay đổi đối với tệp khóa đó trước khi phát hành thư mục ứng viên. Các gói cũ hơn không có tệp khóa vẫn giữ nguyên đường dẫn cài đặt của chúng, nhưng phiên bản các phần phụ thuộc bắc cầu (transitive dependency) không được đóng băng. Hãy đính kèm và xác thực tệp khóa khi chuẩn bị một đợt triển khai đồng loạt có thể lặp lại.

Quá trình cài đặt và kích hoạt tách biệt nhau. Quá trình cài đặt sẽ xác minh mã băm của tệp lưu trữ, cài đặt vào một thư mục anh em mới tinh, thực thi CLI của nó và ghi lại cây phụ thuộc thu được. Việc tái sử dụng phiên bản đó sẽ xác minh toàn bộ biên nhận cài đặt của nó. Quá trình này không sửa chữa trực tiếp trên bản phát hành đang chạy. Các phần phụ thuộc native phải được biên dịch và kiểm thử đúng với hệ điều hành, kiến trúc và runtime Node đích; một runtime đóng băng trên macOS không phải là một gói dành cho Linux.

Một daemon vẫn đang sở hữu các tiến trình ứng dụng cần được khởi động lại có kiểm soát để thực hiện cập nhật toàn bộ node. Trước tiên, hãy ghi nhận chính xác danh mục ứng dụng đang chạy và đã dừng, chính sách khởi động dự án, phiên bản framework hiện tại, đơn vị dịch vụ (service unit), trạng thái riêng tư và hàng đợi sao chép. Mỗi ứng dụng phải khai báo liệu các phần phụ thuộc của nó có độc lập hay không, hoặc cung cấp một hợp đồng ràng buộc framework có thể đảo ngược. Xác minh cả ràng buộc ứng viên lẫn việc khôi phục ràng buộc trước đó trên các bản sao cô lập trước khi bảo trì. Bảo toàn các bản phát hành ứng dụng, thông tin xác thực và dữ liệu trong quá trình khôi phục phiên bản; tuyệt đối không khôi phục một cơ sở dữ liệu sao chép cũ đè lên các mục đã thu thập sau bản sao lưu.

Trước khi kích hoạt, Omnitron đọc các khai báo bootstrap trên đĩa của những ứng dụng từng trực tuyến trước đó bằng trình đọc cô lập của ứng viên, tệp thực thi Node đang phục vụ, các tham số preload, thư mục làm việc và môi trường riêng tư. Một lần đọc thất bại sẽ từ chối việc chuyển đổi trước khi bất kỳ tiến trình nào bị dừng hoặc phần phụ thuộc nào bị ràng buộc lại; CLI và Console đều nhận được cùng một lỗi nâng cấp. Môi trường được giữ nguyên trên node và không bị ghi vào danh mục kiểm kê hay biên nhận khôi phục. Các đường dẫn bootstrap giống hệt nhau chỉ được kiểm tra một lần, các ứng dụng ngoại tuyến không được nhập vào, và các ứng dụng cổ điển vẫn được bảo đảm bởi các hợp đồng ràng buộc và kiểm tra sức khỏe của chúng. Thao tác đọc có tổng thời hạn là hai phút. Bước này xác thực trình nạp (loader) đối chiếu với các ràng buộc ứng dụng hiện tại; nó không thay thế việc kiểm thử các ràng buộc ứng viên trên các bản sao cô lập.

Việc đọc khai báo không nhập toàn bộ mọi module của worker. Trước khi chuyển đổi một runtime ứng dụng cô lập hoặc được ghim phiên bản, hãy xác minh toàn bộ đồ thị phụ thuộc npm vật lý của nó cũng như mã băm của các gói và các addon native. Một phần phụ thuộc được khai báo là `process`, `buffer` hoặc `events` là một gói npm mặc dù Node có module tích hợp trùng tên; một manifest thay thế bằng module tích hợp có thể vượt qua bước kiểm tra mã băm nhưng lại thất bại khi gặp lệnh import như `process/`. Hãy lưu giữ trình xác minh và snapshot phụ thuộc của mỗi lần đăng ký cùng với các artifact của nó, và từ chối các snapshot chưa hoàn chỉnh trước khi dừng các ứng dụng.

Cập nhật từng node một. Xác minh trạng thái sức khỏe, xác thực RPC và tiến trình sao chép của mọi ứng dụng đang chạy trước đó trước khi chuyển sang node tiếp theo. Chỉ riêng một daemon đang chạy là chưa đủ để đáp ứng bước kiểm tra này. [Quy trình chuyển giao backend](./backend-handoff.md) chỉ khả dụng sau khi một quá trình chuyển đổi chủ sở hữu thường trú (resident-owner) được chuẩn bị riêng; một bản nâng cấp gói thông thường không âm thầm thay đổi quyền sở hữu tiến trình hay tài khoản hệ thống.

### Nâng cấp luân phiên và thay thế cơ sở dữ liệu {#rolling-upgrades-and-database-replacement}

Nâng cấp master và các node một cách độc lập. Các master mới đính kèm một biên nhận có phiên bản với `committedIds` và `discardedIds`; các node cũ sẽ bỏ qua trường bổ sung này. Các node mới vẫn chấp nhận các xác nhận cũ và ghi nhận chúng ở trạng thái chưa xác minh. Một worker chỉ đẩy dữ liệu tới một bộ nhận tùy chỉnh cần hỗ trợ cơ chế kéo có xác thực (authenticated pull) trước khi nâng cấp controller của nó. Hãy kiểm tra trạng thái mesh mới nhất và một biên nhận mới trước khi tiếp tục triển khai.

Các ID đang chờ xử lý hiện có vẫn giữ nguyên không đổi trong quá trình migration SQLite. Các mục mới được thêm vào sẽ sử dụng một epoch bộ đệm ngẫu nhiên bền vững và số thứ tự chuỗi trên đường truyền. Do đó, một cơ sở dữ liệu cục bộ mới không thể xung đột với các ID của cơ sở dữ liệu trước đó trong sổ cái của master. Biên nhận từ một epoch khác sẽ bị từ chối. Việc khôi phục một snapshot cơ sở dữ liệu không tương đương với việc tạo mới cơ sở dữ liệu: hãy khôi phục toàn bộ trạng thái của nó cùng nhau và điều phối việc phát lại với master. Không sao chép bảng hoặc đặt lại chuỗi theo cách thủ công.

Bằng chứng SQLite sử dụng trình chạy migration công khai của Omnitron, được hậu thuẫn bởi Titan và Kysera. Các thay đổi schema và lịch sử migration được commit cùng nhau. Quá trình migration có tính bổ sung và không có cơ chế rollback tự động mang tính phá hủy. Các master cũ hơn có thể xác nhận các lô node mới, nhưng biên nhận của chúng vẫn ở trạng thái chưa xác minh. Sau khi một node bắt đầu phát ra các ID kèm định danh epoch, việc hạ cấp tệp nhị phân của nó đòi hỏi một kế hoạch tương thích rõ ràng: một producer cũ hơn sẽ quay lại sử dụng ID dạng số và có thể gửi lại một mục đang chờ xử lý dưới một khóa sổ cái khác. Các bước kiểm tra tính tương thích của backend bao quát cả registry migration của master lẫn local-node. Migration `014_replication_receipts` của master đánh dấu các kết quả lịch sử là chưa xác minh vì không thể suy luận đáng tin cậy các bản ghi đã bị loại bỏ trước đó. Sổ cái khử trùng lặp có một cửa sổ thời gian lưu giữ; nó không phải là một kho lưu trữ exactly-once vô hạn.

## Triển khai bản cập nhật hệ thống Linux {#linux-system-delivery}

Một host Linux đã đăng ký có thể tiếp nhận một operator đủ chuẩn và một host plan
trong khi các dịch vụ hiện tại vẫn tiếp tục chạy. Hãy xem việc chuyển giao (delivery)
và kích hoạt (activation) là hai bước phê duyệt tách biệt. Sử dụng tài khoản quản trị
viên và lưu giữ các inbox ID, manifest digest và bản review gốc cho từng host.

| Giai đoạn | Lệnh | Bằng chứng cần lưu giữ |
| --- | --- | --- |
| Xác định host | `omnitron fleet rollout delivery-recipient <node>` | Đăng ký quản trị đã được ghim. Lệnh này đọc bản ghi của controller mà không cần liên hệ với node. |
| Tiếp nhận gói lưu trữ receiver | `omnitron fleet rollout import-receiver-catalog <directory>` | Bản review catalog cục bộ của gói lưu trữ gốc và bằng chứng kiểm định độc lập. |
| Gắn kết receiver | `omnitron fleet rollout import-receiver <binding>` | Inbox ID cục bộ và manifest cho recipient đã chọn. |
| Cài đặt receiver | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` trả về một digest. `install` và `inspect` yêu cầu digest đó cùng với manifest gốc. Quá trình cài đặt giữ nguyên lựa chọn runtime hiện tại. |
| Nhập operator hoặc plan | `omnitron fleet rollout delivery-import <binding>` | Một inbox cục bộ và manifest riêng biệt cho mỗi lần chuyển giao. |
| Chuyển giao dữ liệu đầu vào | `omnitron fleet rollout delivery <operation> <inboxId>` | Giữ lại recipient digest từ `review`. Sử dụng nó cho `operator` hoặc `plan` và cho `inbox-status` hoặc `inspect` sau này. |
| Xem xét việc chuyển đổi | `omnitron fleet rollout system-transition prepare <inboxId>` | Sử dụng inbox của **plan**, manifest của nó, bản recipient review và phiên bản lựa chọn native. Kiểm tra các stack cùng số lượng ứng dụng và container trả về trước khi phê duyệt. |
| Quan sát quá trình chuyển đổi trực tiếp | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | Kiểm tra các bản xem trước runtime được lưu giữ hoặc tiếp tục quan sát sau khi mất kết nối SSH/controller mà không dừng workload hay chạy lại `apply`. |

Đây là tên các lệnh. Sử dụng `--help` của CLI đã ghim để xem các đầu vào bắt buộc.
Chỉ thao tác `apply` của quá trình chuyển đổi (transition) mới có thể yêu cầu thực
hiện chuyển đổi đã được xem xét. Cả `apply` và `recover` đều yêu cầu digest chuẩn bị
ban đầu trong `--review`, bên cạnh recipient digest trong `--recipient-review`.

Để thay thế nguội trực tiếp không cần giám sát (unattended direct cold A→C replacement)
cho cả ba vai trò trên Linux systemd (bao gồm systemd 249, sử dụng nguyên văn các
tham số `systemd-run`), hãy dùng `xec update deploy <policy>` hoặc
`xec update host-auto <policy>` khi ứng viên C công bố `directPairRestartProtocol: 1`
(được kiểm định trên Node `22.23.4` hoặc `24.10.0` với hai biên nhận build native
liên tiếp `[A, C]`, diễn tập rollback tự động sau 3 lần kiểm tra không đạt sức khỏe
trong ít nhất 30 giây). Sử dụng `xec host-client` để tạo trình khởi chạy quyền `0700`
giúp hạ quyền root thông qua `runuser` cho CLI đã chọn của tài khoản dịch vụ.

**Nếu phản hồi bị mất**, hãy giữ nguyên inbox đó. Đối với cài đặt receiver, sử dụng
`receiver inspect`. Đối với chuyển giao thụ động, hãy đối chiếu `delivery inbox-status`
với `delivery inspect`. Đối với quá trình chuyển đổi, hãy kiểm tra
`system-transition status` / `observe` cùng các biên nhận instance và operator gốc
trước khi cân nhắc khôi phục. Việc gửi thêm một yêu cầu apply khác có thể làm gián
đoạn quá trình chuyển đổi đang diễn ra.

### Nơi host tiếp quản {#linux-host-operations}

Trên recipient, `omnitron service system-delivery` kiểm tra endpoint đã đăng ký,
tài khoản và instance vật lý trước khi nhận tệp. `omnitron service system-preview`
đọc cả hai bản xem trước runtime được lưu giữ dưới tài khoản dịch vụ, và
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`) giám sát quá trình chuyển đổi cặp systemd đã được xem xét.
Cơ chế đối soát phía host có thể kiểm tra một thao tác bị gián đoạn. Việc khởi động
tiến tới (forward boot) sau khi thay thế từ bên ngoài yêu cầu một digest
`review-forward` riêng biệt. `omnitron service system-transition-worker` là một
worker ẩn được khởi chạy bởi cơ chế chuyển đổi. Không gọi lệnh này theo cách thủ công.

Xem [hướng dẫn nâng cấp host 0.4.46](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md),
[hướng dẫn triển khai](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md) và
[hướng dẫn dung lượng cluster](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md)
để biết thông tin đầu vào kiểm định, điều kiện tiếp nhận, chính sách dung lượng replica và quy trình khôi phục.

### Dung lượng cluster và tiếp nhận cuốn chiếu {#cluster-capacity-and-rolling-admission}

Khai báo trường tùy chọn `capacity` (`StackCapacity`) trên một stack trong
`omnitron.config.ts` để tính toán số lượng replica bắt buộc (`serving + reserveNodes`
dựa trên số kết nối đỉnh, số yêu cầu mỗi giây đỉnh và phần dự phòng) cùng chi phí
host tối thiểu tùy chọn. Các đợt triển khai cluster cuốn chiếu (rolling deployment)
sẽ tự động tạm dừng nếu còn lại ít hơn `required - 1` host sẵn sàng khác (với dữ liệu
quan sát cũ không quá `<= 30s`), ưu tiên owner của quá trình di chuyển trước rồi đến
các slot đã được xác nhận trống hoặc đang dừng, và cố định việc phân bổ Redis database
trên toàn stack trước khi lựa chọn theo từng node. Kiểm tra và chuẩn bị trước các bổ
sung bằng lệnh `omnitron topology capacity <project> <stack> [--draft]`.

## Các mô hình đa vùng {#multi-region-patterns}

Sử dụng một cluster ID và cơ sở dữ liệu thẩm quyền (authority database) riêng biệt cho
mỗi vùng (region) độc lập. Một control plane duy nhất xuyên vùng đòi hỏi mọi thành
viên tham gia đều phải kết nối được tới cùng một primary có quyền ghi trong giới hạn
thời gian lease của nó. Các node được quản trị độc lập có thể sử dụng danh mục fleet
(fleet inventory) và sao chép (replication) mà không cần gia nhập vào một cluster.

## Mất kết nối và chuyển đổi dự phòng cơ sở dữ liệu {#connectivity-loss-and-database-failover}

Một controller bị phân mảnh mạng sẽ mất thẩm quyền sử dụng được khi việc gia hạn thất
bại hoặc thời hạn cục bộ đã trôi qua. Một worker không thể đọc từ primary có thẩm quyền
sẽ từ chối hiệu lực dừng mới. Một standby chỉ có quyền đọc không thể cấp phép cho thao
tác dừng. Sau khi khôi phục cơ sở dữ liệu, hãy đối chiếu lịch sử lease đã khôi phục với
các epoch được các recipient chấp nhận. Một epoch cũ hơn hoặc một incarnation xung đột
tại cùng một epoch đòi hỏi phải thực hiện đối soát. Hãy giữ nguyên các application owner
hiện có và kiểm tra các biên nhận của node trước khi thử lại một thao tác dang dở.

## Vận hành {#operations}

| Mục tiêu | Lệnh |
| ---- | ------- |
| Kiểm tra trạng thái cluster | `omnitron cluster status` |
| Từ bỏ quyền lãnh đạo hiện tại (quản trị viên) | `omnitron cluster step-down` |
| Đăng ký một node | `omnitron node add --name N --host H ...` |
| Kiểm tra tất cả các node | `omnitron node check` |
| Liệt kê thành viên fleet và các trạng thái giữ (hold) | `omnitron fleet list` |
| Đặt trạng thái tạm giữ phân bổ (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Khôi phục một thành viên đã drain | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Giải phóng một thành viên đã drain đang ngoại tuyến (quản trị viên) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Kiểm tra kết nối từng node | `omnitron node check <id>` |
| Diễn tập gửi cảnh báo | `omnitron node alert-drill <node> [--reconnect]` |
| Đối soát chỉ số worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Trạng thái fleet | `omnitron fleet status` |
| Sức khỏe fleet | `omnitron fleet health` |
| Chỉ số fleet | `omnitron fleet metrics` |

## Các phản mẫu cần tránh {#anti-patterns}

- **Coi một leader quan sát được là thẩm quyền cho một tác động về sau.** Luôn yêu cầu
  một epoch hiện hành tại transaction cơ sở dữ liệu hoặc tại recipient từ xa.
- **Sử dụng các cơ sở dữ liệu độc lập cho các controller trong cùng một coordination namespace.**
  Tất cả các ứng viên cạnh tranh phải dùng chung một nguồn thẩm quyền có quyền ghi mà
  quá trình khôi phục của nó bảo toàn được các epoch.
- **Trộn lẫn cơ chế bỏ phiếu peer cũ với PostgreSQL lease.** Chuyển đổi toàn bộ các
  thành viên đang bật thông qua một kế hoạch đã được xem xét trước khi tiếp nhận các
  công việc cần điều phối.
- **Xóa các hàng lease đã hết hạn.** Việc này làm đặt lại các fencing epoch; hãy giải
  phóng quyền sở hữu mà không xóa lịch sử của nó.
- **Chờ đợi pool/lock không giới hạn.** Cấu hình thời hạn cấp phát pool hữu hạn; các
  thao tác lease vốn đã giới hạn sẵn câu lệnh SQL và thời gian chờ lock.
- **Coi `OmnitronSync` như một RPC có độ trễ thấp.** Đây là cơ chế sao chép theo lô
  (batch replication) với nhịp kéo từ master danh định là 15 giây. Để điều phối xuyên
  daemon theo thời gian thực, hãy sử dụng RPC trực tiếp tới dịch vụ liên quan.
- **Chỉnh sửa tệp `data/daemon-state.db` của slave và kỳ vọng thay đổi sẽ lan truyền.**
  Các slave nằm ở tuyến dưới của cấu hình master. Mọi chỉnh sửa sẽ bị ghi đè ở lần
  đồng bộ tiếp theo.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md#cluster-subsystem) — vị trí của cluster trong hệ thống
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronFleet`, `OmnitronSync`,
  `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — các trường cấu hình cluster
