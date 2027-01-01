---
id: "vi/omnitron/diagnostics"
slug: "/vi/docs/omnitron/diagnostics"
title: "Chẩn đoán vận hành"
description: "Diễn giải các phát hiện chẩn đoán, truy vết bằng chứng và xác minh quá trình khôi phục trong CLI hoặc Console."
locale: "vi"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "761f281fdd0d671c"
---

# Chẩn đoán vận hành {#operational-diagnostics}

Một kết quả chẩn đoán phải cho biết thành phần nào đã gặp lỗi, những gì đã được
ghi nhận và giải pháp nào có thể khôi phục dịch vụ. Omnitron sử dụng cùng một
giao ước phát hiện lỗi (finding contract) cho các câu lệnh, trạng thái sức khỏe
runtime và các bộ điều hợp thông báo. Việc ghi nhận lỗi không đồng nghĩa với đã
khôi phục, và việc broker tiếp nhận thông điệp không có nghĩa là người nhận đã
đọc được tin nhắn.

`doctor` kiểm tra toàn bộ lược đồ cơ sở dữ liệu nội bộ, bao gồm bảng
`metrics_samples` của Titan. Bước typecheck kiểm thử thông thường sẽ xác minh
danh sách bảng bắt buộc đã bao gồm cả các bảng kế thừa từ module lẫn các bảng
riêng của Omnitron. Việc thiếu bảng metrics là một phát hiện lỗi cơ sở dữ liệu,
chứ không phải một biểu đồ trống ở trạng thái bình thường.

## Điều tra sự cố {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` kiểm tra các volume đang gắn trên host theo yêu cầu
(nhóm theo dấu vân tay socket, ID thiết bị và hệ thống tệp, gắn cờ
`capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`,
`infra.volume-capacity` và `infra.health-probe`), trong khi
`--compare-volumes <file>` so sánh sự khác biệt với một bản chụp nhanh volume đã
lưu (`infra.volume-comparison`).

Phần chẩn đoán node trên Console hiển thị các chỉ báo sức khỏe giống như CLI.
Chỉ báo `runtime-diagnostics` lưu giữ các lỗi runtime chưa được giải quyết.
Hãy mở rộng mục **Bằng chứng và khôi phục** (Evidence and recovery) để xem
nguyên nhân, số lần xảy ra và các bước tiếp theo; liên kết nhật ký vẫn giữ
nguyên node đang chọn. Việc chuyển đổi node sẽ xóa ngay các thông số đọc của
node trước đó. Hộp thoại hiển thị trạng thái đang tải cho đến khi node được chọn
phản hồi, và một yêu cầu cũ hơn không thể ghi đè lên lần kiểm tra mới hơn.

| Ranh giới lỗi | Bằng chứng và phản hồi |
| --- | --- |
| Tiến trình ứng dụng | Titan phân loại các lỗi vận hành và kiểm soát việc tắt tiến trình; Omnitron giám sát trạng thái tiến trình và thu thập nhật ký |
| Tiến trình daemon | Các promise bị từ chối không được xử lý (unhandled rejections), ngoại lệ không được bắt (uncaught exceptions) và lỗi khởi động tạo ra các bản chẩn đoán có cấu trúc và đã được ẩn thông tin nhạy cảm |
| Tác vụ định kỳ | Các tác vụ dọn dẹp phiên, thu thập metrics, đánh giá cảnh báo, fleet heartbeat, xoay vòng nhật ký và sao chép dữ liệu giữ nguyên trạng thái lỗi cho đến khi có một lần chạy thành công |
| Phụ thuộc khi khởi động | Các migration thất bại, thiếu đăng ký bộ lập lịch, telemetry, traces và bầu chọn leader vẫn hiển thị trong trạng thái sức khỏe |
| Cơ sở dữ liệu | Lỗi từ chối truy vấn, nguyên nhân lồng nhau, mã driver, lỗi transaction/rollback và tính toàn vẹn của migration vẫn có thể phân biệt được |
| Bộ quan sát sự kiện | Lỗi bất đồng bộ thông thường và wildcard được truyền về phía gọi; lỗi ở bộ quan sát vòng đời thông báo làm suy giảm trạng thái sức khỏe mà không gửi lại các thông điệp đã chuyển phát |
| Chuyển phát cảnh báo | Hộp thư đi cảnh báo (alert outbox) hiện có giữ lại các chuyển đổi trạng thái đang chờ xử lý và ghi nhận các lỗi chuyển phát, bao gồm trường hợp thiếu consumer |
| Truyền tải thông báo | Bộ điều hợp chẩn đoán phân biệt được các trạng thái đã vào hàng đợi, trùng lặp, consumer không khả dụng và phát hành thất bại |

Trạng thái sức khỏe runtime là một hình chiếu giới hạn của tiến trình daemon
này, không phải một kho lưu trữ sự kiện bền vững thứ hai. Nó chỉ giữ tối đa 100
mã chẩn đoán đang hoạt động và đếm số lần lặp lại. Nhật ký của daemon mới là
bản ghi lưu trữ lâu dài. Các bản ghi bị đẩy ra khỏi bộ nhớ sẽ được báo cáo là
mất phạm vi bao phủ hình chiếu; việc khởi động lại sẽ xóa trạng thái cục bộ của
tiến trình, chứ không xóa nhật ký. Các lỗi không được xử lý sẽ không tự động
được tuyên bố là đã khôi phục. Các tác vụ định kỳ chỉ tự xóa phát hiện lỗi của
mình sau lần thực thi thành công tiếp theo.

Ranh giới stderr khẩn cấp sử dụng cơ chế ghi đồng bộ gốc (native synchronous
writes). Ổ đĩa đầy, pipe đã đóng hoặc bộ mô tả không thể ghi sẽ không thể phát
ra lỗi luồng không được xử lý và làm kết thúc tiến trình chủ quản (owner) trong
khi nó đang báo cáo một sự cố khác. Các lần ghi thất bại vẫn giữ lại số lần
đếm, lỗi gần nhất và dấu thời gian trong trạng thái sức khỏe
`runtime-diagnostics`, ngay cả sau khi phát hiện lỗi ban đầu đã được giải
quyết. Những bản ghi này nằm trong bộ nhớ giới hạn; việc lưu trữ không khả dụng
đồng nghĩa với việc chúng không được ghi nhận bền vững. Lần ghi đầu ra thành
công tiếp theo sẽ xóa lỗi đầu ra hiện tại, trong khi số lần thất bại vẫn được
giữ nguyên. Trạng thái sức khỏe của Titan logger sink và nhật ký ghi bền vững
(durable log journal) tự báo cáo các lỗi bất đồng bộ và xác nhận commit của
riêng chúng; việc tiếp nhận một lời gọi ghi log không chứng minh được rằng dữ
liệu đã được lưu bền vững.

Trình giám sát tiến trình theo dõi các ngoại lệ mà không thay thế chính sách tắt
của Titan. Một ngoại lệ nghiêm trọng (fatal exception) không trở nên an toàn chỉ
bằng việc ghi log lại nó. Trạng thái khỏe mạnh cũng không chứng minh tính đúng
đắn của ứng dụng: hãy đăng ký các bước kiểm tra sức khỏe theo miền nghiệp vụ
(domain health checks) và giám sát phạm vi bao phủ của chúng. Các daemon cũ hơn
không có chỉ báo runtime sẽ xuất hiện dưới dạng phạm vi chưa được kiểm tra trong
`doctor`.

## Host đang chạy nhưng có ổ đĩa bị lỗi {#host-storage-health}

*Có từ Omnitron 0.4.15.*

Một máy chủ vẫn có thể tiếp tục trả lời các yêu cầu sau khi mất một bên của mảng phản chiếu hai đĩa (two-disk mirror). Ổ đĩa còn lại tiếp tục phục vụ các thao tác đọc và ghi, nhưng thêm một lỗi nữa có thể làm toàn bộ mảng đĩa ngoại tuyến. Biểu đồ dung lượng trống hay một lượt kiểm tra sức khỏe ứng dụng thành công không thể cho bạn biết hiện còn bao nhiêu bản sao dữ liệu.

Mỗi daemon Linux đọc danh mục lưu trữ từ kernel của chính nó theo chu kỳ giám sát. Quy tắc tích hợp sẵn **Lưu trữ Linux bị suy giảm** (Linux storage degraded) sẽ mở một cảnh báo nghiêm trọng ngay khi xác nhận lỗi đầu tiên. Đối với mảng RAID1, ba quan sát sau đây có thể xuất hiện trong cùng một sự cố.

| Quan sát từ kernel | Diễn giải cho người vận hành |
| --- | --- |
| `md0` báo cáo `degraded=1` và chỉ một trong hai thành viên đang đồng bộ | Mảng phản chiếu đã mất khả năng dự phòng. |
| `nvme1` báo cáo `state=dead` | Linux không thể sử dụng bộ điều khiển đó được nữa. |
| `nvme1n1` báo cáo `sectors=0` | Namespace hiện không cung cấp dung lượng khả dụng nào. |

Mở mục **Cảnh báo** (Alerts) để xác định node đang báo cáo. Với quyền đọc hệ thống, nút **Kiểm tra lưu trữ** (Inspect storage) sẽ đưa bạn trực tiếp tới tab **Lưu trữ** (Storage) của host đó. Sử dụng lệnh `omnitron --json system --node <node-id>` để lấy cùng dữ liệu đó qua mạng lưới đã xác thực. Lỗi từ kernel giúp xác định các thiết bị bị ảnh hưởng. Kỹ thuật viên phần cứng có thể dựa vào các quan sát này để phân biệt lỗi ổ đĩa với các vấn đề ở khe cắm, bộ điều khiển hoặc nguồn điện.

Các mẫu thu thập lặp lại sẽ cập nhật trên cùng một sự cố. Một node bị mất kết nối, một thiết bị không thể đọc được hoặc một mảng phản chiếu đang trong quá trình tái tạo đều không thể xác nhận đã khôi phục. Ngay khi daemon ghi nhận các thiết bị bị ảnh hưởng hoặc mảng phản chiếu liên quan đã phục hồi, nó sẽ ghi lại trạng thái chuyển sang đã giải quyết. Daemon khởi phát sẽ chuyển các thay đổi trạng thái nghiêm trọng qua alert sink đã cấu hình. Controller sẽ hiển thị sự cố khi node đồng bộ hóa. Hãy cập nhật controller trước, sau đó mới đến các node được giám sát. Các daemon phiên bản cũ có thể báo cáo dung lượng trống mà không báo cáo tình trạng sức khỏe phần cứng.

## Tiến trình, sức khỏe và điều kiện tiên quyết để khởi động {#process-health-and-start-prerequisites}

`stack list`, `stack status` và Console hiển thị vòng đời tiến trình tách biệt
với sức khỏe ứng dụng. **Running** (Đang chạy) nghĩa là các tiến trình kỳ vọng
được ghi nhận đang trực tuyến; điều đó không chứng minh các bước kiểm tra
nghiệp vụ của chúng đã vượt qua. **Healthy** (Khỏe mạnh), **Health warning**
(Cảnh báo sức khỏe), **Unhealthy** (Không khỏe mạnh) và **Health unknown**
(Không rõ sức khỏe) mô tả kết quả của các bước kiểm tra đó. Một ứng dụng bị
dừng có chủ đích sẽ có trạng thái sức khỏe là **Not running** (Không chạy), thay
vì một lỗi thăm dò giả định.

Chi tiết stack vẫn giữ nguyên thông tin về ứng dụng, node vật lý và các kiểm
tra bị lỗi hoặc cảnh báo. Một replica khỏe mạnh không thể che lấp một replica
chưa được quan sát trên node khác. Các phép đo bị thiếu và các lượt đọc
owner/node thất bại vẫn ở trạng thái không xác định. Các trình đọc stack cục bộ
chạy đồng thời sẽ dùng chung một kết quả quan sát từ owner, và một tiến trình bị
thay thế trong lúc đọc sẽ không thể kế thừa trạng thái sức khỏe của tiến trình
trước đó. CLI và Console sử dụng cùng một kết quả đọc thông qua
`stackHealthReading` và `healthLabel` từ `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Điều kiện tiên quyết để khởi động** (Start prerequisites — `stack diagnose`) là
một bước kiểm tra trước (preflight) tách biệt và chỉ đọc: nó giải thích việc
khởi động sẽ yêu cầu hoặc thay đổi những gì. Lệnh này không khởi chạy ứng dụng và
không thể xác định trước sức khỏe của một lần khởi chạy trong tương lai.

## Quyền sở hữu hạ tầng của stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` và tính năng chẩn đoán stack của
Console kiểm tra thẩm quyền cấp phát trước khi kiểm tra các dịch vụ được suy
luận. Đối với quyền sở hữu hạ tầng `controller` và `external`, mục **Quyền sở
hữu hạ tầng** (Infrastructure ownership) giải thích bên nào nắm quyền cấp
phát/migration và mục **Kết nối ứng dụng** (Application connections) vẫn ở trạng
thái **unknown** (không xác định) cho đến khi khả năng kết nối tới endpoint,
thông tin xác thực và lược đồ thực sự được kiểm tra. Node sẽ không tạo cơ sở dữ
liệu hay container thay thế để làm cho kết quả đọc chuyển sang màu xanh. Các khai
báo hạ tầng xung đột hoặc thiếu liên kết nguồn controller sẽ chặn quá trình
chẩn đoán với lý do cấu hình. Xem thêm
[quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership).

## Kết nối RPC và sao chép dữ liệu {#rpc-connection-and-replication}

Chạy `omnitron node check <id>` hoặc mở **Nodes → Diagnostics**. Cả hai đều sử dụng cùng một kết quả đọc kết nối. Một ứng dụng đang chạy, một máy có thể truy cập qua SSH và một phiên RPC đã xác thực hoạt động bình thường là các quan sát riêng biệt.

Chế độ xem stack và bản phát hành báo cáo **Đã quan sát inventory** hoặc **Inventory không khả dụng**. Trạng thái sau có nghĩa là controller không thể đọc quyền sở hữu ứng dụng; nó không chứng minh máy chủ hoặc lớp truyền tải đang ngoại tuyến. Cấu trúc liên kết giữ node đó ở trạng thái **không rõ**, và `stack status` báo cáo inventory của nó là **chưa quan sát**. Sử dụng chẩn đoán node để phân biệt lỗi kết nối với chủ sở hữu tiến trình không khả dụng; quá trình sao chép dữ liệu vẫn có thể hoạt động trong khi inventory ứng dụng không khả dụng.

| Quan sát | Ý nghĩa và bước tiếp theo |
| --- | --- |
| Kết nối trực tiếp / qua SSH | Có RPC heartbeat gần đây và thông tin xác thực dịch vụ đã được xác minh; kiểm tra sao chép dữ liệu riêng |
| Đang mở / đang xác thực | Đang trong quá trình thiết lập kết nối |
| Ngắt kết nối / đang thử lại | Đọc lỗi truyền tải, lỗi dọn dẹp, thời gian thử lại tiếp theo và số lần thử |
| Heartbeat cũ | Không rõ khả năng truy cập hiện tại; một ping thành công trước đây không đồng nghĩa với trạng thái khỏe mạnh hiện tại |
| Đang bắt kịp | Quá trình phân phối đang hoạt động, nhưng mục chờ cũ nhất đã ít nhất 60 giây |
| Phân phối đang hoạt động, tuổi hàng đợi không khả dụng | Một node cũ hơn báo cáo các xác nhận nhưng không thể chứng minh tuổi hàng đợi; hãy nâng cấp nó để xác minh độ trễ |
| Sao chép bị trễ | Có các mục đang chờ và không có xác nhận nào đến trong 60 giây |
| Sao chép thất bại | Kiểm tra lỗi đọc, tiếp nhận hoặc xác nhận được báo cáo; các mục trong hàng đợi vẫn đang chờ |
| Sao chép không rõ | Không có kết nối đã xác thực gần đây hoặc kết quả đọc sao chép mới nào khả dụng |

Master thường pull mỗi 15 giây. **Đồng bộ hoàn toàn** có nghĩa là hàng đợi trống. **Theo kịp** yêu cầu cả xác nhận gần đây lẫn mục chờ cũ nhất dưới 60 giây. Chỉ riêng một xác nhận mới không thể chứng minh điều này: một lượng tồn đọng lớn và cũ vẫn có thể đang trong quá trình bắt kịp. Các node cũ hơn không có bằng chứng về tuổi hàng đợi sẽ hiển thị **phân phối đang hoạt động, tuổi hàng đợi không khả dụng**, thay vì trạng thái đồng bộ màu xanh. Chi tiết chẩn đoán bao gồm `oldestPendingAgeMs`, `lastSyncAgeMs` cục bộ của node (để tránh lệch đồng hồ), và `deliveryRatePerSecond` trên cửa sổ trượt 60 giây, bao gồm cả thời gian nhàn rỗi. Chỉ các hàng mới được xác nhận mới được tính; các xác nhận trùng lặp không làm mới tiến trình. Lỗi đọc cơ sở dữ liệu được lan truyền dưới dạng không khả dụng, không bao giờ dưới dạng hàng đợi trống. Trường `connected` kế thừa của slave đại diện cho kênh push tùy chọn của nó và không phải là bằng chứng về quá trình sao chép do master điều khiển. Một yêu cầu trạng thái thất bại được hiển thị là **không khả dụng**, kèm theo lý do.

Bộ chuyển tiếp telemetry tùy chọn có quan sát tường minh riêng, được CLI và Console diễn giải giống hệt nhau thông qua `relayReading(data)` từ `@omnitron-dev/omnitron/relay-reading`. Một controller sử dụng trình tổng hợp cơ sở dữ liệu cục bộ sẽ báo cáo **cơ sở dữ liệu cục bộ** mà không cần lớp truyền tải từ xa. Bộ chuyển tiếp đã dừng, thiếu đích đến, lỗi truyền tải hoặc các mục bị rớt vẫn hiển thị rõ ràng. Các worker báo cáo **không áp dụng** vì log và metrics của chúng sử dụng outbox sao chép bền vững; hãy kiểm tra bằng chứng xác nhận của nó ở trên. Đây là phản hồi tường minh từ node, không bao giờ là suy luận từ việc thiếu lỗi dịch vụ. Các node cũ hơn không có hợp đồng này, xác thực thất bại và đọc thất bại vẫn ở trạng thái **không khả dụng** kèm lý do, không tạo ra bộ đếm không mất dữ liệu giả mạo.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Các sự kiện ngắt kết nối Netron và lỗi heartbeat sẽ kích hoạt kết nối lại với backoff từ 5 giây đến 2 phút. Quá trình dọn dẹp peer và SSH tunnel chạy độc lập và có thời hạn kết hợp là năm giây, do đó một thao tác đóng bị kẹt không thể vô hiệu hóa việc thử lại. Một kết nối thay thế sẽ xác thực lại. `authenticated` chỉ trở thành true sau khi peer đó chấp nhận thông tin xác thực dịch vụ, và được đặt lại khi ngắt kết nối. Phản hồi từ peer cũ không thể ghi đè trạng thái của nó hoặc xác nhận công việc mới. Các thao tác RPC không được phát lại ngầm định; chỉ các thao tác bất biến (idempotent) có thể thử lại một cách tường minh mới tham gia thử lại.

`OmnitronNodes.getMeshStatus()` bao gồm `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` và `lastPullAt`. Các dấu thời gian này mô tả các quan sát, không phải sự đảm bảo giữa các lần thăm dò. Console làm mới hộp thoại chẩn đoán đang mở mỗi năm giây và tạm dừng các yêu cầu khi hộp thoại bị ẩn hoặc đang bận.

## Dịch vụ cổ điển và công việc đã hoàn thành {#classic-services-and-completed-work}

Các ứng dụng được khởi chạy thông qua `script` khai báo `readiness` trong mục ecosystem của chúng. Nếu không có nó, chúng vẫn ở trạng thái `degraded` với `readiness_not_configured`: chỉ riêng trạng thái `online` không thiết lập tính sẵn sàng. Các ứng dụng bootstrap gốc sử dụng `hooks.onHealthCheck`; các probe HTTP tùy chọn có thể bổ sung cho đánh giá đó.

```typescript
{
  name: 'service',
  script: './service.mjs',
  readiness: {
    intervalMs: 5_000,
    timeoutMs: 3_000,
    probes: [{
      name: 'service HTTP', type: 'http',
      url: 'http://127.0.0.1:4720/health',
      expect: { status: 'ok', revision: expectedRevision },
    }],
  },
}
```

Một probe HTTP yêu cầu mã trạng thái kỳ vọng (mặc định là 200), từ chối chuyển hướng và tùy chọn khớp chính xác các trường JSON cấp cao nhất. Việc này kiểm tra một hợp đồng đã khai báo, không phải tất cả các nghiệp vụ kinh doanh. Dùng `/` không có `expect` cho frontend; dùng các trường miền nghiệp vụ cho một dịch vụ. Phản hồi bị giới hạn ở mức 64 KiB; thông tin chẩn đoán không bao giờ bao gồm nội dung phản hồi hoặc chuỗi truy vấn URL. Thông tin xác thực trong URL bị từ chối.

Đối với một background worker cổ điển, hãy khai báo một probe `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Báo cáo **sau khi công việc thực sự hoàn thành**, không phải theo một bộ đếm thời gian độc lập với công việc đó:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Các lỗi nên công bố trạng thái `unhealthy` kèm tên các mục kiểm tra thất bại và gợi ý khắc phục. Một báo cáo `degraded` ban đầu có thể giải thích rằng chu kỳ đầu tiên vẫn đang chờ xử lý. Hãy await mỗi lần ghi; hàm trợ giúp sẽ thay thế nguyên tử một tệp có quyền mode-0600. Nó là một thao tác rỗng (no-op) bên ngoài supervisor khi không có đường dẫn báo cáo nào được cấu hình. Không có heartbeat khỏe mạnh tự động. Đặt giới hạn độ mới để bao phủ công việc thực tế cộng với khoảng thời gian nhàn rỗi bình thường của nó; báo cáo bị thiếu, cũ, sai định dạng hoặc có thời gian ở tương lai sẽ khiến kiểm tra sẵn sàng thất bại.

Omnitron truyền `OMNITRON_HEALTH_FILE` (được phân giải theo `cwd` của ứng dụng) và một `OMNITRON_RUN_ID` mới cho mỗi lần khởi chạy cổ điển. Các wrapper phải kế thừa các biến này. Báo cáo từ một lần khởi chạy trước đó sẽ bị từ chối. Các ngôn ngữ khác có thể công bố nguyên tử cùng một hợp đồng JSON UTF-8 này:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` là thời gian Unix tính bằng mili-giây tại thời điểm hoàn thành; hãy sử dụng thời gian thực tế, không dùng ví dụ này. Báo cáo chấp nhận 1–32 mục kiểm tra được đặt tên và tối đa 64 KiB. Symlink và tệp đặc biệt bị từ chối. Một lỗi tổng thể không thể bị che giấu bởi các mục kiểm tra đạt yêu cầu. Các worker bootstrap sử dụng health hook của Titan thay vì tệp heartbeat.

Các phép đo được kích hoạt theo nhu cầu bởi các trình đọc sức khỏe. Các lần đọc đồng thời dùng chung một probe; kết quả được lưu đệm trong `intervalMs` (mặc định 5 giây). Cấu hình thay đổi hoặc lần khởi chạy mới sẽ làm mất hiệu lực bộ đệm đó. Các chuyển đổi trạng thái tạo ra sự kiện log daemon `application.readiness.changed`. Lệnh CLI `health`, các probe `health-check` đã khai báo và Console đều sử dụng cùng các phép đo này. Sau khi thêm khai báo heartbeat, hãy khởi động lại worker tương ứng để nhận các biến kênh.

### Bản phát hành bất biến {#immutable-releases}

Người vận hành có thể thêm kiểm tra sẵn sàng HTTP mà không cần chỉnh sửa bản phát hành đã cài đặt. Trong tệp `~/.omnitron/config.json` của node, `applicationReadiness` ánh xạ chính xác tên ứng dụng đầy đủ tới cùng hợp đồng probe đó. Ví dụ:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Hợp nhất trường này vào cấu hình daemon hiện có; không thay thế các cài đặt khác. Khởi động lại daemon có kiểm soát sẽ kích hoạt nó. Ký tự đại diện (wildcard) và việc chèn heartbeat bị từ chối. Đây là phương án dự phòng khi ứng dụng không có khai báo readiness; khai báo thuộc về ứng dụng sẽ được ưu tiên. Trạng thái sức khỏe miền nghiệp vụ gốc luôn được bảo toàn. Một bản phát hành ứng dụng mới nên tự khai báo hợp đồng của riêng nó, cho phép loại bỏ phương án dự phòng của người vận hành này trong quá trình triển khai bình thường.

## Trạng thái container và ý định của stack {#container-state-and-stack-intent}

Chỉ báo Docker đọc dữ liệu từ Docker và sổ đăng ký stack cục bộ. Các container của một stack cục bộ đang được bật hoặc đang chạy là bắt buộc: container bị thiếu hoặc đã dừng sẽ làm kiểm tra sức khỏe thất bại. Các healthcheck đang unhealthy/starting vẫn được hiển thị. Một container đã dừng sạch sẽ của một stack cục bộ đã tắt được biết đến sẽ được báo cáo là không hoạt động có chủ đích; healthcheck lỗi cũ của nó không bị coi là lỗi hiện tại. Cơ chế này không bao giờ khởi động, xóa hoặc tạo lại container. Một container đã dừng bị bỏ sót khỏi **danh mục trình đối soát hiện tại** của stack đang hoạt động sẽ bị báo cáo là đã ngừng sử dụng. Chỉ riêng tên stack khớp nhau không thể chứng minh việc ngừng sử dụng. Một container đã ngừng sử dụng nhưng vẫn đang chạy vẫn là một cảnh báo, và các container bắt buộc bị thiếu vẫn bị tính là lỗi.

Quyền sở hữu không rõ ràng là một cảnh báo, không phải bằng chứng cho thấy một container là không cần thiết. Cấu hình chưa được tải, các stack chưa đăng ký và các lần đọc trạng thái mong muốn thất bại vẫn được hiển thị tường minh. Hãy kiểm tra cấu hình dự án, quá trình khởi động stack và log container trước khi thay đổi ý định. Việc Docker không khả dụng sẽ làm chỉ báo thất bại ngay cả khi trạng thái trình đối soát lưu đệm trước đó tuyên bố sẵn sàng. Tất cả các lý do thất bại đồng thời đều được giữ lại.

## Tính sẵn sàng theo miền nghiệp vụ {#domain-readiness}

Trạng thái tiến trình và tính sẵn sàng trả lời các câu hỏi khác nhau. `online` có nghĩa là tiến trình được giám sát đang chạy. Một worker có event loop hoạt động bình thường vẫn có thể không ghi được dữ liệu hoặc không hoàn thành được nghiệp vụ kinh doanh của nó.

Triển khai `hooks.onHealthCheck(app)` trong bootstrap và trả về hợp đồng `AppHealthAnswer` công khai:

```typescript
import type { AppHealthAnswer } from '@omnitron-dev/omnitron';

const report: AppHealthAnswer = {
  status: 'unhealthy',
  checks: [{
    name: 'ingestion',
    status: 'fail',
    message: 'source_stale: no committed observations in the required window. Check collector errors and queue write capacity.',
  }],
};
```

Đặt tên cho dependency hoặc luồng bị lỗi. Bao gồm mã lỗi ổn định, điều kiện quan sát được, tác động lên dịch vụ và bước kiểm tra hữu ích tiếp theo. Trả về các thông tin này trong `checks[].message`; một đối tượng `details` riêng tư không được chuyển tiếp dưới dạng các mục kiểm tra chẩn đoán. Daemon thêm tiền tố tên ứng dụng/tiến trình và chuyển cùng các thông báo đó tới `omnitron health <app>` và chế độ xem sức khỏe ứng dụng của Console.

- Kiểm tra công việc thành công và độ mới của dữ liệu, không chỉ kết nối. Redis có thể trả lời `PING` trong khi từ chối ghi do OOM; một collector có thể nhận sự kiện mà không commit bất kỳ sự kiện nào.
- Tính đến mọi luồng bắt buộc. Kết quả bị thiếu, chu kỳ cũ và phản hồi không đọc được không được phép trở thành khỏe mạnh thông qua một danh sách rỗng hoặc một trạng thái mặc định.
- Bảo toàn đánh giá thất bại của worker khi điều chỉnh một định dạng sức khỏe cũ hơn. Không nâng cấp trạng thái của nó chỉ vì bộ điều hợp không thể xác định nguyên nhân.
- Ghi log các chuyển đổi thất bại và phục hồi bằng structured logger của Titan. Bao gồm danh tính tài nguyên và bằng chứng, ẩn các lần thăm dò khỏe mạnh không thay đổi, đồng thời tránh bí mật và payload yêu cầu thô.
- Chỉ khôi phục trạng thái khỏe mạnh sau khi công việc bắt buộc thành công. Việc kết nối lại một nguồn có thể khiến một cửa sổ dữ liệu bị thiếu trong vài phút; hãy giữ lại giải thích đó cho đến khi cửa sổ dữ liệu có thể sử dụng được. Không xóa bằng chứng lỗi hoặc tự bịa ra dữ liệu bị thiếu.

Để tổng hợp các mục kiểm tra miền nghiệp vụ đã hoàn thành thành một `AppHealthAnswer` duy nhất mà không lặp lại các probe (trong khi vẫn giữ lại các lỗi không nghiêm trọng được chấp nhận), hãy sử dụng `aggregateAppHealth(checks, { running, nonCritical })` được export từ `@omnitron-dev/omnitron/health`.

Để xác minh các bảng, cột và khóa ngoại PostgreSQL bắt buộc trong quá trình khởi động mà không kéo theo runtime của Omnitron daemon, hãy import trình kiểm tra schema độc lập từ `@omnitron-dev/omnitron/readiness` (được re-export từ `@omnitron-dev/titan-database/readiness`):

```typescript
import {
  requirePostgresSchema,
  requiredColumn,
  nullableColumn,
  SchemaReadinessError,
  type PostgresSchemaRequirement,
} from '@omnitron-dev/omnitron/readiness';

type Pool = Parameters<typeof requirePostgresSchema>[0];

const schema: PostgresSchemaRequirement = {
  name: 'orders-service',
  tables: {
    orders: {
      columns: {
        id: requiredColumn('uuid'),
        settled_at: nullableColumn('timestamptz'),
      },
    },
  },
};

export async function assertSchema(pool: Pool) {
  try {
    await requirePostgresSchema(pool, schema);
  } catch (err) {
    if (err instanceof SchemaReadinessError) throw err;
    throw err;
  }
}
```

Đối với các thử nghiệm đã đăng ký, hãy đặt các bộ điều hợp chẩn đoán bên ngoài các artifact bất biến của worker. Xác minh các artifact đã ghim trước và sau khi kích hoạt, và chỉ khởi động lại worker bị ảnh hưởng. Quá trình khôi phục vận hành không được âm thầm tạo ra một bản triển khai mới dưới một danh tính thử nghiệm hiện có.

## Giám sát bảo trì với cùng hợp đồng sức khỏe {#supervise-maintenance-with-the-same-health-contract}

Hãy khai báo tác vụ bảo trì hạ tầng dưới dạng một ứng dụng hệ sinh thái khi tác vụ đó cần vòng đời độc lập. Sử dụng Titan Scheduler cho chu kỳ chạy, ngăn chặn chồng chéo và quá trình tắt. Trả về các kiểm tra có tên thông qua `onHealthCheck` để CLI và Console báo cáo cùng một chính sách, lần thực thi hoàn tất gần nhất, dung lượng của thành phần phụ thuộc và hành động khôi phục. Chỉ riêng một nhịp của trình lập lịch không phải là bằng chứng cho thấy thao tác đó đã thành công.

Đối với một pipeline luồng bền vững, chính sách dọn dẹp an toàn cần có cả ranh giới tuổi dữ liệu lẫn xác nhận từ mọi consumer group. Hãy kiểm tra vị trí của các group và các mục đang chờ xử lý một cách nguyên tử cùng với thao tác xóa; một ranh giới được tính toán từ lần quan sát trước có thể đã lỗi thời. Từ chối dọn dẹp khi thiếu journal consumer bắt buộc. Giới hạn khối lượng công việc mỗi chu kỳ và thử lại bằng cách tính lại ranh giới sau khi bị mất phản hồi. Mặc định đặt thành phần bảo trì tái sử dụng ở chế độ chỉ quan sát; biến việc xóa chủ động thành một chính sách triển khai tường minh.

Việc khôi phục dung lượng phải vẫn khả thi ngay cả khi các thao tác ghi thông thường bị từ chối. Ví dụ, việc cắt gọn luồng nội tuyến gắn với `XADD` không thể giải phóng bộ nhớ khi Redis từ chối toàn bộ thao tác ghi do lỗi OOM. Hãy kiểm thử cơ chế dọn dẹp độc lập dưới lỗi thực tế đó, cũng như với các mục đang chờ xử lý, tồn đọng chưa đọc, nhiều consumer và trường hợp tạo consumer giữa lúc quan sát và thực thi. Một chỉ báo dung lượng phải đọc ngân sách ghi và giữ nguyên trạng thái lỗi cho đến khi công việc hữu ích hoạt động trở lại.

Hãy ghi nhật ký các chuyển đổi trạng thái và bản tóm tắt công việc có giới hạn, thay vì ghi lại mọi lần thăm dò thành công. Hiển thị chế độ chỉ quan sát và việc dọn dẹp bị chặn dưới dạng trạng thái sẵn sàng suy giảm (degraded readiness), kèm theo lý do dữ liệu được giữ lại. Giữ phần bảo trì tách biệt khỏi các tạo phẩm ứng dụng bất biến khi việc thay đổi chính sách vận hành không được làm thay đổi phần triển khai đã đăng ký của một thử nghiệm. Hãy tài liệu hóa cả các giới hạn lưu giữ của chính producer; một cơ chế bảo vệ bảo trì không thể cam kết các đảm bảo mạnh hơn toàn bộ pipeline.

## Một hợp đồng độc lập với tầng vận chuyển {#one-transport-independent-contract}

Import từ `@omnitron-dev/omnitron/diagnostics`, hoặc từ `@omnitron-dev/titan/diagnostics` trong một ứng dụng Titan độc lập.

- `DiagnosticFinding`: `id` ổn định, mức độ nghiêm trọng, tiêu đề, bằng chứng và hướng khắc phục tùy chọn.
- `DiagnosticEvent`: một finding kèm theo `eventId`, dấu thời gian, nguồn, trạng thái phát sinh/đã giải quyết, và các định danh tương quan/tài nguyên tùy chọn.
- `DiagnosticSink.deliver(event)`: trả về biên nhận đã xếp hàng/trùng lặp hoặc từ chối.
- `describeError`: định dạng nguyên nhân lồng nhau có giới hạn và an toàn với chu trình, bao gồm `AggregateError` và mã lỗi driver cơ sở dữ liệu. `describeError(error, 0, sensitiveValues)` cũng ẩn các giá trị thông tin xác thực được cung cấp trước khi cắt ngắn thông điệp hoặc nguyên nhân lồng nhau; hãy dùng hàm này khi lỗi của tiến trình con có thể chứa thông tin xác thực dưới dạng đối số vị trí.
- `sanitizeDiagnostic`: xác thực hợp đồng, lọc danh sách trường cho phép, ẩn các dạng thông tin xác thực phổ biến và giới hạn độ dài văn bản/bằng chứng trước khi gửi.

Chỉ gửi các sự kiện vận hành thực tế. Việc ẩn thông tin xác thực là một lớp phòng vệ, không phải sự cho phép để đưa vào nội dung yêu cầu, dữ liệu cá nhân, giá trị SQL trực tiếp hay siêu dữ liệu tùy ý. Stack thô, header và các đối tượng payload không được bộ chuyển đổi chuyển tiếp.

## Bộ chuyển đổi thông báo Titan tùy chọn {#optional-titan-notification-adapter}

Các tích hợp riêng cho từng nền tảng nhắn tin được tách biệt một cách có chủ đích. Cầu nối dùng chung sử dụng tầng vận chuyển `titan-notifications` đã cấu hình, cùng hàng đợi, chính sách thử lại và DLQ của nó. Nó không tạo ra công cụ gửi cạnh tranh nào và không gửi gì cho đến khi được kết nối và gọi một cách tường minh.

```typescript
import { NotificationsModule } from '@omnitron-dev/titan-notifications';
import {
  DiagnosticNotificationsModule, DIAGNOSTIC_NOTIFICATION_SINK,
} from '@omnitron-dev/titan-notifications/diagnostics';

const diagnosticsModule = DiagnosticNotificationsModule.forRoot({
  notifications: NotificationsModule.forRoot({ redis: process.env.REDIS_URL! }),
  channel: 'diagnostics.operational',
});
// Import diagnosticsModule in your Titan module and inject
// DIAGNOSTIC_NOTIFICATION_SINK where diagnostics are published.
```

Hãy đăng ký một consumer trước khi phát hành thông điệp. Thông điệp sử dụng kiểu `operational.diagnostic` và siêu dữ liệu `schemaVersion: 1`. Kênh mặc định là `diagnostics.operational`; các sự kiện nghiêm trọng/lỗi sẽ yêu cầu mức ưu tiên khẩn cấp/cao. Cơ chế chống trùng lặp sử dụng định danh sự kiện và chuyển đổi trạng thái với cửa sổ vận chuyển 24 giờ. Hãy tái sử dụng cùng một định danh qua các lần thử lại. Việc gửi ngoài cửa sổ đó có thể bị trùng lặp, và phía nhận phải luôn đảm bảo tính lũy đẳng. Biên nhận đã xếp hàng chỉ xác nhận ở phía broker. Xác nhận của consumer, các lần thử lại và xử lý DLQ mới quyết định việc gửi tiếp theo; không có cam kết gửi chính xác một lần từ đầu đến cuối.

`DiagnosticDeliveryError` có nghĩa là không có consumer hoặc lần phát hành chưa được xác nhận. Một luồng bị lỗi sẽ làm từ chối toàn bộ quá trình phân phối đồng thời (fan-out), ngay cả khi các luồng khác đã chấp nhận. Hãy thử lại với cùng định danh sự kiện: các luồng đã xác nhận sẽ loại bỏ trùng lặp ở lần thử lại, trong khi các luồng bị lỗi có thể tiếp nhận nó. Lỗi Redis và xác nhận không hợp lệ không bao giờ được tính là bản sao trùng lặp. Nguyên nhân ở tầng vận chuyển được giữ lại kèm theo việc ẩn thông tin xác thực, kể cả khi một bộ quan sát lỗi gặp sự cố song song với quá trình phát hành. Điều này cho phép một producer bền vững hiện có giữ lại bản ghi đang chờ của nó cho đến khi mọi luồng phù hợp đều xác nhận sự kiện.

Các khóa chống trùng lặp tường minh giữ nguyên dấu câu thông qua mã hóa phần trăm (percent encoding). Khi nâng cấp, các khóa trước đây từng bị thay đổi bằng phép thay thế dấu gạch dưới sẽ bắt đầu một cửa sổ chống trùng lặp mới trên broker. Tính lũy đẳng của consumer phải xử lý được các lần thử lại vượt qua ranh giới triển khai đó.

## Kết nối hộp thư đi cảnh báo Omnitron hiện có {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` chuyển đổi payload của `monitoring.alertSink` sang hợp đồng dùng chung. Hãy gọi hàm này từ phương thức được công khai đã cấu hình làm đích nhận cảnh báo của bạn. Nó giữ nguyên các định danh ổn định qua các lần thử lại và tạo ra các định danh sự kiện riêng biệt cho trạng thái kích hoạt và đã giải quyết.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Hộp thư đi cảnh báo hiện tại gửi các chuyển đổi trạng thái cảnh báo nghiêm trọng tới các đích nhận đã cấu hình. Bộ chuyển đổi này không tự động chuyển tiếp mọi dòng nhật ký hay phát hiện lúc chạy. Dấu thời gian của nó ghi nhận thời điểm tiếp nhận tại bộ chuyển đổi; định danh cảnh báo gốc vẫn sẵn có để đối chiếu tương quan. Định tuyến nhắn tin, thông tin xác thực, chính sách người nhận và leo thang xử lý là trách nhiệm riêng mà phía consumer cần bổ sung.

## Danh sách kiểm tra tiêm lỗi {#failure-injection-checklist}

Hãy kiểm thử các trường hợp bị từ chối truy cập, cơ sở dữ liệu không thể kết nối, lỗi hoàn tác (rollback), thiếu consumer cảnh báo, trình xử lý sự kiện bị từ chối và khả năng khôi phục sau mỗi lỗi tạm thời. Kiểm tra nguyên nhân gốc, trạng thái sức khỏe và mã thoát, sau đó xác minh rằng các lần thử lại không lặp lại các tác động đã được xác nhận. Tài liệu [Đảm bảo di chuyển dữ liệu](migrations.md) mô tả các ranh giới giao dịch và mã kiểm tra (checksum) được sử dụng bởi mọi tầng của framework.


## Cạn kiệt lưu trữ và quyền sở hữu thực thi {#storage-exhaustion-and-execution-ownership}

Một thao tác ghi trạng thái nền bị lỗi được ghi nhận ngay lập tức và được tiến trình sở hữu thường trú (resident owner) giữ lại. Nó không trở thành một promise rejection chưa được xử lý. Các bản chụp nhanh (snapshot) của tiến trình sở hữu báo cáo số lượt ghi đang chờ, số lần ghi thất bại và lỗi lưu trữ bền vững hiện tại; `execution.state-persistence` đưa cùng phát hiện này vào trạng thái sức khỏe trên CLI và Console. Một bản chụp nhanh **đầy đủ** hoặc thao tác xóa sạch thành công sau đó có thể khôi phục tính bền vững của trạng thái hiện tại. Cho đến lúc đó, thao tác đẩy trạng thái xuống đĩa của tiến trình sở hữu sẽ từ chối và không thể chứng nhận quá trình tắt sạch.

Chỉ báo sức khỏe `log-sinks` báo cáo các lỗi đích ghi ở backend và các khoảng thiếu hụt byte. `execution.log-sinks` báo cáo bằng chứng tương đương của tiến trình sở hữu thường trú. Các nhật ký (journal) khỏe mạnh vẫn tiếp tục nhận bản ghi khi một đích khác bị đầy. Các lần ghi thành công sau đó không xóa bỏ các byte chưa được xác nhận hoặc bị rớt trước đó, và thông báo lỗi vận chuyển tùy chỉnh bị loại khỏi phản hồi sức khỏe. Hãy kiểm tra dung lượng đích ghi và các nhật ký được lưu giữ trước khi đưa ra khẳng định về tính đầy đủ của dữ liệu lịch sử.

Chỉ riêng mã thoát bằng 0 của backend không chứng minh được đó là một lần tắt nền tảng có chủ đích. Khi tiến trình sở hữu không còn, bộ giám sát yêu cầu một biên nhận `clean:true` khớp với PID của tiến trình sở hữu mà nó đã quan sát và lần khởi động máy chủ hiện tại trước khi thoát ở trạng thái đã dừng. Một biên nhận bẩn, bị thiếu hoặc đã cũ sẽ giữ guardian ở trạng thái bị chặn kèm theo lý do đối soát; nó không bao giờ khởi chạy một tiến trình sở hữu khác đè lên các tiến trình ứng dụng vẫn đang tồn tại. Nếu tệp trạng thái của chính bộ giám sát không thể ghi được, trạng thái nội bộ của nó sẽ giữ lại lỗi lưu trữ bền vững đó trong bộ nhớ.
