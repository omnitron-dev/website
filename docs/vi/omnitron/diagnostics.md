---
id: "vi/omnitron/diagnostics"
slug: "/vi/docs/omnitron/diagnostics"
title: "Chẩn đoán vận hành"
description: "Diễn giải một phát hiện chẩn đoán, truy vết bằng chứng và xác minh quá trình phục hồi trong CLI hoặc Console."
locale: "vi"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "b73d3253f089d60e"
---

# Chẩn đoán vận hành {#operational-diagnostics}

Một kết quả chẩn đoán phải cho biết điều gì đã gặp sự cố, những gì đã được ghi nhận và điều gì có thể khôi phục dịch vụ. Omnitron sử dụng cùng một quy ước phát hiện lỗi trong các lệnh, trạng thái sức khỏe runtime và bộ điều hợp thông báo. Việc ghi nhận không đồng nghĩa với phục hồi, và việc broker chấp nhận không đồng nghĩa với việc người nhận đã nhận được thông báo.

`doctor` kiểm tra toàn bộ schema cơ sở dữ liệu nội bộ, bao gồm cả bảng `metrics_samples` của Titan. Quá trình typecheck kiểm thử thông thường sẽ xác minh rằng danh sách bảng bắt buộc bao gồm cả các bảng kế thừa từ module cũng như các bảng riêng của Omnitron. Một bảng metrics bị thiếu là một phát hiện lỗi cơ sở dữ liệu, chứ không phải một biểu đồ trống bình thường.

## Điều tra sự cố {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron --json doctor --storage-job policy.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` kiểm tra các volume được gắn trên máy chủ theo yêu cầu (nhóm theo dấu vân tay socket, ID thiết bị và ID hệ thống tệp, gắn cờ `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` và `infra.health-probe`), `--compare-volumes <file>` so sánh sự khác biệt với một ảnh chụp volume đã lưu (`infra.volume-comparison`), và `--storage-job <file>` (loại trừ lẫn nhau với `--compare-volumes`) kiểm tra một tệp JSON `StorageJobPolicy` cục bộ dựa trên một lần đọc `OmnitronInfra.observeStorage()` mà không giữ chỗ dung lượng hay xác minh ghi dữ liệu (`data.jobCoverage`, `writeVerified: false`, phát hiện `infra.storage-job` khi phạm vi bao phủ không đầy đủ; `data.complete` tiếp tục chỉ phản ánh các kiểm tra tích hợp sẵn).

Chẩn đoán node trên Console hiển thị các chỉ báo sức khỏe giống như trên CLI. Chỉ báo `runtime-diagnostics` lưu giữ các lỗi runtime chưa được giải quyết. Mở rộng mục **Evidence and recovery** để xem nguyên nhân, số lần xuất hiện và các bước tiếp theo; liên kết nhật ký giữ nguyên node đã chọn. Việc chuyển đổi node sẽ xóa ngay lập tức các chỉ số của node trước đó. Hộp thoại hiển thị trạng thái đang tải cho đến khi node được chọn phản hồi, và một yêu cầu cũ hơn không thể ghi đè lên một lần kiểm tra mới hơn.

| Ranh giới sự cố | Bằng chứng và phản ứng |
| --- | --- |
| Tiến trình ứng dụng | Titan phân loại các lỗi vận hành và kiểm soát quá trình tắt; Omnitron giám sát trạng thái tiến trình và thu thập nhật ký |
| Tiến trình daemon | Các unhandled rejection, uncaught exception và lỗi khởi động tạo ra các chẩn đoán có cấu trúc và đã được ẩn thông tin nhạy cảm |
| Công việc theo lịch trình | Dọn dẹp phiên, thu thập metrics, đánh giá cảnh báo, heartbeat của fleet, xoay vòng nhật ký và sao chép dữ liệu giữ nguyên trạng thái lỗi cho đến khi chạy thành công |
| Các phụ thuộc khi khởi động | Migration thất bại, thiếu đăng ký bộ lập lịch, telemetry, trace và bầu chọn leader vẫn hiển thị trong trạng thái sức khỏe |
| Cơ sở dữ liệu | Lỗi truy vấn bị từ chối, nguyên nhân lồng nhau, mã driver, lỗi transaction/rollback và tính toàn vẹn của migration vẫn có thể phân biệt được |
| Bộ quan sát sự kiện | Các lỗi bất đồng bộ thông thường và wildcard được truyền tới bên gọi; lỗi ở bộ quan sát vòng đời thông báo làm suy giảm trạng thái sức khỏe mà không gửi lại các thông báo đã giao |
| Gửi cảnh báo | Outbox cảnh báo hiện có giữ lại các chuyển đổi đang chờ xử lý và ghi nhận các lỗi gửi, bao gồm cả trường hợp thiếu consumer |
| Vận chuyển thông báo | Bộ điều hợp chẩn đoán phân biệt giữa trạng thái đã vào hàng đợi, trùng lặp, consumer không khả dụng và xuất bản thất bại |

Trạng thái sức khỏe runtime là một hình chiếu có giới hạn của tiến trình daemon này, không phải là một kho lưu trữ sự kiện bền vững thứ hai. Nó lưu tối đa 100 mã chẩn đoán đang hoạt động và đếm số lần lặp lại. Nhật ký của daemon mới là bản ghi bền vững. Các bản ghi bị loại bỏ do đầy bộ nhớ được báo cáo là mất phạm vi hình chiếu; việc khởi động lại sẽ xóa trạng thái cục bộ của tiến trình, không xóa nhật ký. Các lỗi chưa được xử lý không tự động được tuyên bố là đã phục hồi. Các tác vụ định kỳ chỉ xóa phát hiện lỗi của chính chúng sau lần thực thi thành công tiếp theo.

Ranh giới stderr khẩn cấp sử dụng cơ chế ghi đồng bộ gốc. Một ổ đĩa đầy, pipe đã đóng hoặc descriptor không thể ghi sẽ không thể phát ra lỗi luồng chưa được xử lý và làm sập tiến trình chủ sở hữu trong khi nó đang báo cáo một lỗi khác. Các lần ghi thất bại vẫn giữ lại số lần đếm, lỗi gần nhất và dấu thời gian trong trạng thái sức khỏe `runtime-diagnostics`, ngay cả sau khi phát hiện lỗi ban đầu đã được giải quyết. Các bản ghi này nằm trong bộ nhớ giới hạn; bộ nhớ lưu trữ không khả dụng đồng nghĩa với việc chúng không được ghi lại bền vững. Lần thử xuất dữ liệu thành công tiếp theo sẽ xóa lỗi xuất hiện tại, trong khi số lần thất bại vẫn được giữ nguyên. Trạng thái sức khỏe của Titan logger sink và nhật ký log bền vững tự báo cáo các lỗi bất đồng bộ và xác nhận commit của riêng chúng; việc chấp nhận một lời gọi ghi log không chứng minh được tính bền vững.

Bộ giám sát tiến trình quan sát các ngoại lệ mà không thay thế chính sách tắt của Titan. Một ngoại lệ nghiêm trọng không trở nên an toàn chỉ bằng cách ghi log nó. Một trạng thái khỏe mạnh cũng không chứng minh được tính đúng đắn của ứng dụng: hãy đăng ký các kiểm tra sức khỏe theo miền nghiệp vụ và theo dõi phạm vi bao phủ của chúng. Các daemon cũ hơn không có chỉ báo runtime sẽ xuất hiện dưới dạng phạm vi chưa được kiểm tra trong `doctor`.

## Máy chủ đang chạy với ổ đĩa bị lỗi {#host-storage-health}

*Khả dụng từ Omnitron 0.4.15.*

Một máy chủ vẫn có thể tiếp tục trả lời các yêu cầu sau khi mất một bên của mảng mirror hai đĩa. Đĩa còn lại phục vụ các thao tác đọc và ghi, nhưng thêm một lỗi nữa có thể làm toàn bộ mảng ngừng hoạt động. Biểu đồ dung lượng trống hoặc kiểm tra sức khỏe ứng dụng thành công không thể cho bạn biết còn lại bao nhiêu bản sao dữ liệu.

Mỗi daemon Linux tự đọc danh mục lưu trữ từ kernel theo chu kỳ giám sát. Quy tắc tích hợp sẵn **Linux storage degraded** sẽ mở một cảnh báo nghiêm trọng ngay khi xác nhận lỗi đầu tiên. Đối với một mảng mirror RAID1, ba quan sát sau có thể xuất hiện trong cùng một sự cố.

| Quan sát từ kernel | Diễn giải của người vận hành |
| --- | --- |
| `md0` báo cáo `degraded=1` và một trong hai thành viên đang đồng bộ | Mảng mirror đã mất tính dự phòng. |
| `nvme1` báo cáo `state=dead` | Linux không thể sử dụng bộ điều khiển đó được nữa. |
| `nvme1n1` báo cáo `sectors=0` | Namespace hiện không cung cấp dung lượng khả dụng nào. |

Mở **Alerts** để xác định node đang báo cáo. Với quyền đọc hệ thống, **Inspect storage** sẽ đưa bạn thẳng đến tab **Storage** của máy chủ đó. Sử dụng `omnitron --json system --node <node-id>` để lấy dữ liệu tương tự qua mạng lưới mesh đã xác thực. Một lỗi kernel sẽ xác định các thiết bị bị ảnh hưởng. Kỹ thuật viên phần cứng có thể sử dụng những quan sát đó để phân biệt ổ đĩa hỏng với các sự cố về khe cắm, bộ điều khiển hoặc nguồn điện.

Các mẫu lặp lại sẽ cập nhật cùng một sự cố. Một node bị mất kết nối, một thiết bị không thể đọc hoặc một mảng mirror vẫn đang được xây dựng lại không thể xác nhận sự phục hồi. Khi daemon quan sát thấy các thiết bị bị ảnh hưởng hoặc các mảng mirror liên quan đã được khôi phục, nó sẽ ghi nhận một chuyển đổi trạng thái đã giải quyết. Daemon gốc sẽ gửi các chuyển đổi nghiêm trọng thông qua alert sink đã cấu hình. Controller hiển thị sự cố khi node đồng bộ. Hãy cập nhật controller trước, sau đó đến các node được giám sát. Các daemon cũ hơn có thể báo cáo dung lượng trống mà không báo cáo tình trạng sức khỏe phần cứng.

## Tiến trình, trạng thái sức khỏe và điều kiện tiên quyết khi khởi động {#process-health-and-start-prerequisites}

`stack list`, `stack status` và Console hiển thị vòng đời tiến trình tách biệt với trạng thái sức khỏe ứng dụng. **Running** có nghĩa là các tiến trình dự kiến đã được quan sát thấy đang trực tuyến; điều đó không chứng minh các kiểm tra miền nghiệp vụ của chúng đã đạt. **Healthy**, **Health warning**, **Unhealthy** và **Health unknown** mô tả các kiểm tra đó. Một ứng dụng bị dừng có chủ đích có trạng thái sức khỏe là **Not running**, thay vì một lỗi thăm dò giả định.

Chi tiết stack lưu giữ thông tin về ứng dụng, node vật lý và các kiểm tra bị lỗi hoặc cảnh báo. Một replica khỏe mạnh không thể che giấu một replica chưa được quan sát trên một node khác. Các phép đo bị thiếu và các lần đọc chủ sở hữu/node thất bại vẫn ở trạng thái không xác định. Các trình đọc stack cục bộ đồng thời chia sẻ một lần quan sát của chủ sở hữu, và một tiến trình bị thay thế trong quá trình đọc đó không thể kế thừa trạng thái sức khỏe của tiến trình trước đó. CLI và Console sử dụng cùng một kết quả đọc thông qua `stackHealthReading` và `healthLabel` từ `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites** (`stack diagnose`) là một bước kiểm tra trước (preflight) riêng biệt, chỉ đọc: nó giải thích việc khởi động sẽ yêu cầu hoặc thay đổi những gì. Nó không khởi động ứng dụng và không thể xác định trước trạng thái sức khỏe của một lần khởi chạy trong tương lai.

## Quyền sở hữu hạ tầng của stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` và trình chẩn đoán stack của Console kiểm tra thẩm quyền cấp phát trước khi kiểm tra các dịch vụ được suy luận. Đối với quyền sở hữu hạ tầng `controller` và `external`, **Infrastructure ownership** giải thích ai là người sở hữu việc cấp phát/migration và **Application connections** vẫn giữ trạng thái **unknown** cho đến khi khả năng kết nối tới endpoint, thông tin xác thực và schema thực sự được kiểm tra. Node không tạo ra cơ sở dữ liệu hoặc container thay thế để làm cho chỉ số đó chuyển sang màu xanh. Các khai báo hạ tầng xung đột hoặc thiếu liên kết nguồn của controller sẽ chặn quá trình chẩn đoán kèm theo lý do cấu hình. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership).

## Kết nối RPC và sao chép dữ liệu {#rpc-connection-and-replication}

Chạy `omnitron node check <id>` hoặc mở **Nodes → Diagnostics**. Cả hai đều sử dụng cùng một kết quả đo kết nối. Một ứng dụng đang chạy, một máy có thể truy cập qua SSH và một phiên RPC đã xác thực hoạt động bình thường là các quan sát tách biệt nhau.

Các chế độ xem stack và bản phát hành báo cáo **Đã ghi nhận kiểm kê** (**Inventory observed**) hoặc **Kiểm kê không khả dụng** (**Inventory unavailable**). Trường hợp sau có nghĩa là controller không thể đọc quyền sở hữu ứng dụng; điều này không chứng minh máy chủ hay lớp truyền tải đang ngoại tuyến. Cấu trúc liên kết (topology) vẫn giữ node đó ở trạng thái **không xác định** (**unknown**), và `stack status` báo cáo kiểm kê của node đó là **chưa quan sát được** (**unobserved**). Hãy sử dụng phần chẩn đoán node để phân biệt lỗi kết nối với việc chủ sở hữu tiến trình không khả dụng; quá trình sao chép dữ liệu vẫn có thể hoạt động trong khi kiểm kê ứng dụng không khả dụng.

| Quan sát | Ý nghĩa và bước tiếp theo |
| --- | --- |
| Kết nối trực tiếp / qua SSH | Có heartbeat RPC gần đây và thông tin xác thực dịch vụ đã được kiểm chứng; kiểm tra sao chép dữ liệu riêng |
| Đang mở / đang xác thực | Quá trình thiết lập kết nối đang diễn ra |
| Đã ngắt kết nối / đang thử lại | Đọc lỗi truyền tải, lỗi dọn dẹp, thời điểm thử lại tiếp theo và số lần đã thử |
| Heartbeat cũ (stale) | Khả năng kết nối hiện tại chưa xác định; một lần ping thành công trước đó không đồng nghĩa với trạng thái khỏe mạnh hiện tại |
| Đang bắt kịp (catching up) | Quá trình phân phối đang hoạt động, nhưng mục chờ xử lý cũ nhất đã tồn tại ít nhất 60 giây |
| Phân phối hoạt động, không có tuổi hàng đợi | Một node phiên bản cũ hơn báo cáo đã xác nhận nhưng không thể chứng minh tuổi hàng đợi; hãy nâng cấp node để kiểm chứng độ trễ |
| Sao chép dữ liệu bị chậm | Có các mục đang chờ nhưng chưa nhận được xác nhận nào trong 60 giây |
| Sao chép dữ liệu bị lỗi | Kiểm tra lỗi đọc, tiếp nhận hoặc xác nhận được báo cáo; các mục trong hàng đợi vẫn đang chờ xử lý |
| Trạng thái sao chép chưa xác định | Không có kết nối đã xác thực gần đây hoặc không có số liệu đo sao chép mới nào khả dụng |

Master thường thực hiện pull mỗi 15 giây. **Đã đồng bộ** (**In sync**) có nghĩa là hàng đợi trống. **Theo kịp tiến độ** (**Keeping up**) đòi hỏi cả hai điều kiện: có xác nhận gần đây và mục chờ xử lý cũ nhất dưới 60 giây. Chỉ riêng một xác nhận mới không thể chứng minh điều này: một lượng tồn đọng lớn từ trước vẫn có thể đang trong quá trình bắt kịp. Các node cũ hơn không có bằng chứng về tuổi hàng đợi sẽ hiển thị **phân phối hoạt động, không có tuổi hàng đợi**, thay vì trạng thái đồng bộ màu xanh. Chi tiết chẩn đoán bao gồm `oldestPendingAgeMs`, `lastSyncAgeMs` cục bộ trên node (để tránh lệch đồng hồ), và `deliveryRatePerSecond` trên cửa sổ trượt 60 giây, bao gồm cả thời gian nhàn rỗi. Chỉ các hàng mới được xác nhận mới đóng góp vào chỉ số này; các xác nhận trùng lặp không làm mới tiến độ. Lỗi đọc cơ sở dữ liệu được lan truyền dưới dạng không khả dụng, không bao giờ hiển thị như một hàng đợi trống. Trường `connected` kế thừa trên slave đại diện cho kênh push tùy chọn của nó và không phải là bằng chứng về quá trình sao chép do master điều phối. Một yêu cầu trạng thái thất bại sẽ hiển thị là **không khả dụng** (**unavailable**), kèm theo lý do.

Relay telemetry tùy chọn có quan sát tường minh riêng, được CLI và Console diễn giải đồng nhất thông qua `relayReading(data)` từ `@omnitron-dev/omnitron/relay-reading`. Một controller sử dụng bộ tổng hợp cơ sở dữ liệu cục bộ sẽ báo cáo **cơ sở dữ liệu cục bộ** (**local database**) mà không yêu cầu kết nối truyền tải từ xa. Relay bị dừng, thiếu đích đến, lỗi truyền tải hoặc các mục bị bỏ qua vẫn được hiển thị rõ ràng. Các worker báo cáo **không áp dụng** (**not applicable**) vì log và metric của chúng sử dụng replication outbox bền vững; hãy kiểm tra bằng chứng xác nhận của outbox ở trên. Đây là phản hồi tường minh từ node, không bao giờ là suy đoán từ việc thiếu lỗi dịch vụ. Các node cũ hơn chưa có hợp đồng này, lỗi xác thực và lỗi đọc vẫn ở trạng thái **không khả dụng** (**unavailable**) kèm lý do, mà không tạo ra các bộ đếm không mất mát giả tạo.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Các sự kiện ngắt kết nối Netron và lỗi heartbeat sẽ kích hoạt kết nối lại với cơ chế backoff từ 5 giây đến 2 phút. Việc dọn dẹp peer và SSH tunnel chạy độc lập và có thời hạn kết hợp là 5 giây, vì vậy một thao tác đóng bị kẹt không thể vô hiệu hóa việc thử lại. Một kết nối thay thế sẽ thực hiện xác thực lại. `authenticated` chỉ trở thành `true` sau khi peer đó chấp nhận thông tin xác thực dịch vụ, và được đặt lại khi ngắt kết nối. Phản hồi từ peer cũ không thể ghi đè trạng thái của peer mới hoặc xác nhận công việc mới. Các thao tác RPC không được phát lại (replay) một cách ngầm định; chỉ những thao tác lũy đẳng (idempotent) được đánh dấu tường minh là có thể thử lại mới tham gia cơ chế thử lại.

`OmnitronNodes.getMeshStatus()` bao gồm `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` và `lastPullAt`. Các dấu thời gian này mô tả những quan sát tại thời điểm đo, không phải sự đảm bảo giữa các lần thăm dò (poll). Console làm mới hộp thoại chẩn đoán đang mở mỗi 5 giây và tạm dừng các yêu cầu khi hộp thoại bị ẩn hoặc đang bận.

## Dịch vụ cổ điển và công việc đã hoàn thành {#classic-services-and-completed-work}

Các ứng dụng được khởi chạy thông qua `script` phải khai báo `readiness` trong mục cấu hình ecosystem của chúng. Nếu không có khai báo này, chúng sẽ giữ trạng thái `degraded` với mã `readiness_not_configured`: chỉ riêng trạng thái `online` không xác lập trạng thái sẵn sàng. Các ứng dụng bootstrap gốc (native) sử dụng `hooks.onHealthCheck`; các probe HTTP tùy chọn có thể bổ sung cho kết luận đó.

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

Một probe HTTP yêu cầu mã trạng thái kỳ vọng (mặc định là 200), từ chối chuyển hướng (redirect) và tùy chọn khớp chính xác các trường JSON ở cấp cao nhất. Điều này kiểm tra một hợp đồng đã khai báo, chứ không kiểm tra toàn bộ các nghiệp vụ. Hãy dùng `/` không kèm `expect` cho frontend; dùng các trường nghiệp vụ cho service. Phản hồi được giới hạn ở mức 64 KiB; thông tin chẩn đoán không bao giờ bao gồm nội dung phản hồi (response body) hay chuỗi truy vấn (query string) của URL. Thông tin xác thực trong URL sẽ bị từ chối.

Đối với một background worker cổ điển, hãy khai báo một probe `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Báo cáo **sau khi công việc thực sự hoàn thành**, không báo cáo theo bộ định thời (timer) độc lập với công việc đó:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Các lỗi cần xuất bản trạng thái `unhealthy` kèm tên các bước kiểm tra bị lỗi và gợi ý khắc phục. Một báo cáo `degraded` ban đầu có thể giải thích rằng chu kỳ đầu tiên vẫn đang chờ hoàn tất. Hãy `await` mỗi lần ghi; hàm trợ giúp sẽ thay thế một cách nguyên tử (atomically) tệp có quyền mode-0600. Nó là một thao tác không làm gì (no-op) bên ngoài supervisor khi không có đường dẫn báo cáo nào được cấu hình. Không có cơ chế heartbeat khỏe mạnh tự động. Hãy đặt giới hạn độ mới (freshness) để bao phủ thời gian làm việc thực tế cộng với khoảng nghỉ bình thường của nó; một báo cáo bị thiếu, quá hạn (stale), sai định dạng hoặc có thời gian ở tương lai đều khiến kiểm tra sẵn sàng thất bại.

Omnitron truyền `OMNITRON_HEALTH_FILE` (được phân giải theo `cwd` của ứng dụng) và một `OMNITRON_RUN_ID` mới cho mỗi lần khởi chạy cổ điển. Các wrapper phải kế thừa các biến này. Một báo cáo từ lần khởi chạy trước sẽ bị từ chối. Các ngôn ngữ khác có thể xuất bản nguyên tử cùng hợp đồng JSON UTF-8 đó:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` là thời gian Unix tính bằng mili-giây tại thời điểm hoàn tất; hãy dùng thời gian thực tế, không dùng giá trị ví dụ này. Báo cáo chấp nhận 1–32 bước kiểm tra được đặt tên và tối đa 64 KiB. Symlink và các tệp đặc biệt đều bị từ chối. Một lỗi tổng thể không thể bị che giấu bởi các bước kiểm tra đạt yêu cầu. Các worker bootstrap sử dụng health hook của Titan thay cho tệp heartbeat.

Các phép đo được thực hiện theo nhu cầu bởi các trình đọc trạng thái sức khỏe. Các lần đọc đồng thời dùng chung một probe; kết quả được lưu đệm (cache) trong `intervalMs` (mặc định 5 giây). Cấu hình thay đổi hoặc lần khởi chạy mới sẽ làm mất hiệu lực bộ đệm đó. Các chuyển đổi trạng thái tạo ra sự kiện log daemon `application.readiness.changed`. Lệnh CLI `health`, các probe `health-check` đã khai báo và Console đều sử dụng cùng các phép đo này. Sau khi thêm khai báo heartbeat, hãy khởi động lại worker của nó để nhận các biến kênh.

### Bản phát hành bất biến {#immutable-releases}

Người vận hành có thể thêm kiểm tra sẵn sàng HTTP mà không cần chỉnh sửa một bản phát hành đã cài đặt. Trong `~/.omnitron/config.json` của node, `applicationReadiness` ánh xạ chính xác tên ứng dụng đầy đủ (qualified app name) tới cùng hợp đồng probe đó. Ví dụ:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Hợp nhất (merge) trường này vào cấu hình daemon hiện có; không thay thế các thiết lập khác. Một lần khởi động lại daemon có kiểm soát sẽ kích hoạt nó. Ký tự đại diện (wildcard) và việc chèn heartbeat đều bị từ chối. Đây là phương án dự phòng khi ứng dụng không có khai báo readiness; khai báo thuộc sở hữu của ứng dụng sẽ được ưu tiên hơn. Kiểm tra sức khỏe nghiệp vụ gốc luôn được bảo toàn. Một bản phát hành ứng dụng mới nên tự khai báo hợp đồng của riêng mình, cho phép gỡ bỏ phương án dự phòng của người vận hành này trong quá trình triển khai bình thường.

## Trạng thái container và ý định của stack {#container-state-and-stack-intent}

Chỉ báo Docker đọc dữ liệu từ Docker và sổ đăng ký stack cục bộ. Các container của một local stack đang bật hoặc đang chạy là bắt buộc: các container bị thiếu hoặc đã dừng sẽ khiến kiểm tra sức khỏe thất bại. Các healthcheck đang ở trạng thái unhealthy/starting vẫn được hiển thị. Một container đã dừng sạch sẽ của một local stack đã tắt được biết đến sẽ được báo cáo là ngừng hoạt động có chủ đích; healthcheck lỗi cũ của nó không bị coi là lỗi hiện tại. Cơ chế này không bao giờ khởi động, xóa hoặc tạo lại container. Một container đã dừng bị bỏ sót khỏi **kiểm kê reconciler hiện tại** của stack đang hoạt động sẽ được báo cáo là đã ngừng sử dụng (retired). Chỉ riêng tên stack khớp nhau không thể chứng minh container đã ngừng sử dụng. Một container đã ngừng sử dụng nhưng vẫn đang chạy sẽ giữ trạng thái cảnh báo, và các container bắt buộc bị thiếu vẫn khiến kiểm tra thất bại.

Quyền sở hữu không xác định là một cảnh báo, không phải bằng chứng cho thấy container là không cần thiết. Cấu hình chưa được tải, các stack chưa đăng ký và các lần đọc trạng thái mong muốn thất bại vẫn được hiển thị tường minh. Hãy kiểm tra cấu hình dự án, quá trình khởi động stack và log của container trước khi thay đổi ý định cấu hình. Việc Docker không khả dụng sẽ khiến chỉ báo thất bại ngay cả khi trạng thái reconciler được lưu đệm trước đó khẳng định đã sẵn sàng. Tất cả các lý do thất bại xảy ra đồng thời đều được giữ lại.

## Trạng thái sẵn sàng theo nghiệp vụ {#domain-readiness}

Trạng thái tiến trình và trạng thái sẵn sàng trả lời những câu hỏi khác nhau. `online` có nghĩa là tiến trình được giám sát đang chạy. Một worker có event loop hoạt động bình thường vẫn có thể không ghi được dữ liệu hoặc không hoàn tất được thao tác nghiệp vụ của mình.

Triển khai `hooks.onHealthCheck(app)` trong bootstrap và trả về hợp đồng công khai `AppHealthAnswer`:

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

Nêu rõ tên dependency hoặc stream bị lỗi. Bao gồm mã lỗi ổn định, điều kiện quan sát được, tác động lên dịch vụ và bước kiểm tra hữu ích tiếp theo. Trả về các thông tin này trong `checks[].message`; một đối tượng `details` riêng tư sẽ không được chuyển tiếp dưới dạng các kiểm tra chẩn đoán. Daemon sẽ thêm tiền tố tên ứng dụng/tiến trình và chuyển tiếp cùng các thông điệp đó tới `omnitron health <app>` và chế độ xem sức khỏe ứng dụng của Console.

- Kiểm tra công việc thành công và độ mới của dữ liệu (freshness), không chỉ kiểm tra kết nối. Redis có thể trả lời `PING` trong khi từ chối lệnh ghi vì OOM; một collector có thể nhận được sự kiện mà không commit bất kỳ sự kiện nào.
- Theo dõi đầy đủ mọi stream bắt buộc. Kết quả bị thiếu, chu kỳ quá hạn và câu trả lời không đọc được không được phép trở thành khỏe mạnh thông qua một danh sách rỗng hoặc một trạng thái mặc định.
- Bảo toàn kết luận lỗi của worker khi điều chỉnh (adapt) một cấu trúc health cũ hơn. Không nâng cấp trạng thái đó thành khỏe mạnh chỉ vì adapter không thể xác định nguyên nhân.
- Ghi log các lần chuyển đổi trạng thái lỗi và phục hồi bằng logger có cấu trúc của Titan. Bao gồm định danh tài nguyên và bằng chứng, bỏ qua các lần thăm dò khỏe mạnh không thay đổi, và tránh ghi thông tin bí mật cũng như payload yêu cầu thô.
- Chỉ khôi phục trạng thái khỏe mạnh sau khi công việc bắt buộc thành công. Việc kết nối lại một nguồn dữ liệu có thể khiến một cửa sổ dữ liệu chưa hoàn chỉnh trong vài phút; hãy giữ lại lời giải thích đó cho đến khi cửa sổ dữ liệu có thể sử dụng được. Không xóa bằng chứng lỗi hoặc tự tạo ra dữ liệu bị thiếu.

Để tổng hợp các bước kiểm tra nghiệp vụ đã hoàn tất thành một `AppHealthAnswer` duy nhất mà không lặp lại các probe (trong khi vẫn bảo toàn các lỗi không nghiêm trọng được chấp nhận), hãy sử dụng `aggregateAppHealth(checks, { running, nonCritical })` được export từ `@omnitron-dev/omnitron/health`.

Để kiểm chứng các bảng, cột và khóa ngoại PostgreSQL bắt buộc trong quá trình khởi động mà không kéo theo runtime của daemon Omnitron, hãy import trình kiểm tra schema độc lập từ `@omnitron-dev/omnitron/readiness` (được re-export từ `@omnitron-dev/titan-database/readiness`):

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

Đối với các thử nghiệm (experiment) đã đăng ký, hãy đặt các adapter chẩn đoán bên ngoài các artifact worker bất biến. Kiểm chứng các artifact đã ghim (pinned) trước và sau khi kích hoạt, và chỉ khởi động lại worker bị ảnh hưởng. Quá trình khôi phục vận hành không được phép âm thầm tạo ra một bản triển khai mới dưới một định danh thử nghiệm hiện có.

## Giám sát bảo trì bằng cùng một hợp đồng sức khỏe {#supervise-maintenance-with-the-same-health-contract}

Khai báo tác vụ bảo trì hạ tầng như một ứng dụng trong hệ sinh thái khi nó cần vòng đời độc lập. Sử dụng Titan Scheduler cho chu kỳ chạy, ngăn chặn chồng chéo và tắt ứng dụng. Trả về các kiểm tra có tên thông qua `onHealthCheck` để CLI và Console báo cáo cùng một chính sách, lần thực thi hoàn tất gần nhất, dung lượng phụ thuộc và hành động khôi phục. Chỉ riêng một nhịp kích hoạt (tick) của bộ lập lịch không phải là bằng chứng cho thấy thao tác đó đã thành công.

Đối với một pipeline luồng bền vững (durable stream pipeline), chính sách dọn dẹp an toàn cần cả giới hạn độ tuổi lẫn xác nhận (acknowledgement) từ mọi consumer group. Kiểm tra vị trí của các group và các mục đang chờ xử lý một cách nguyên tử (atomic) cùng với thao tác xóa; ranh giới được tính từ một lần quan sát trước đó có thể đã lỗi thời. Từ chối dọn dẹp khi thiếu journal consumer bắt buộc. Giới hạn khối lượng công việc mỗi chu kỳ và thử lại bằng cách tính toán lại ranh giới sau khi bị mất phản hồi. Mặc định một thành phần bảo trì tái sử dụng ở chế độ quan sát; đặt việc xóa chủ động thành một chính sách triển khai tường minh.

Khả năng khôi phục dung lượng phải luôn hoạt động ngay cả khi các thao tác ghi thông thường bị từ chối. Ví dụ, việc cắt tỉa luồng nội tuyến (inline stream trimming) gắn với `XADD` không thể giải phóng bộ nhớ khi Redis từ chối toàn bộ thao tác ghi với lỗi OOM. Hãy kiểm thử tác vụ dọn dẹp độc lập dưới lỗi thực tế đó, cũng như với các mục đang chờ xử lý, tồn đọng chưa đọc, nhiều consumer và tình huống tạo mới consumer giữa lúc quan sát và thực thi. Chỉ báo dung lượng phải đọc ngân sách ghi (write budget) và giữ nguyên trạng thái lỗi cho đến khi công việc hữu ích hoạt động trở lại.

Chỉ ghi nhật ký các lần chuyển đổi trạng thái và tóm tắt khối lượng công việc giới hạn, không ghi lại mọi lần thăm dò thành công. Hiển thị chế độ chỉ quan sát và trạng thái dọn dẹp bị chặn dưới dạng mức sẵn sàng suy giảm (degraded readiness), kèm theo lý do dữ liệu được giữ lại. Tách biệt tác vụ bảo trì khỏi các artifact ứng dụng bất biến khi việc thay đổi chính sách vận hành không được làm thay đổi phần triển khai đã đăng ký của một thử nghiệm. Ghi tài liệu về giới hạn lưu giữ của chính producer nữa; một cơ chế bảo vệ bảo trì không thể cam kết đảm bảo mạnh hơn toàn bộ pipeline.

## Một hợp đồng độc lập với tầng truyền tải {#one-transport-independent-contract}

Import từ `@omnitron-dev/omnitron/diagnostics`, hoặc từ `@omnitron-dev/titan/diagnostics` trong ứng dụng Titan độc lập.

- `DiagnosticFinding`: `id` ổn định, mức độ nghiêm trọng (severity), tiêu đề, bằng chứng và biện pháp khắc phục tùy chọn.
- `DiagnosticEvent`: một finding kèm theo `eventId`, dấu thời gian, nguồn, trạng thái kích hoạt/đã giải quyết (raised/resolved), và các mã định danh tương quan/tài nguyên tùy chọn.
- `DiagnosticSink.deliver(event)`: trả về biên nhận đã vào hàng đợi/trùng lặp (queued/duplicate) hoặc từ chối.
- `describeError`: định dạng chuỗi nguyên nhân lồng nhau có giới hạn và an toàn trước vòng lặp, bao gồm `AggregateError` và mã trình điều khiển cơ sở dữ liệu. `describeError(error, 0, sensitiveValues)` cũng che giấu các giá trị thông tin xác thực được cung cấp trước khi cắt ngắn thông điệp hoặc nguyên nhân lồng nhau; hãy dùng hàm này khi lỗi từ tiến trình con có thể chứa thông tin xác thực dưới dạng đối số vị trí.
- `sanitizeDiagnostic`: xác thực hợp đồng, lọc danh sách trường được phép (allowlist), che giấu các dạng thông tin xác thực phổ biến và giới hạn kích thước văn bản/bằng chứng trước khi gửi.

Chỉ gửi các dữ kiện vận hành. Việc che giấu thông tin xác thực là một lớp phòng vệ, không phải sự cho phép để đưa vào nội dung yêu cầu (request body), dữ liệu cá nhân, giá trị SQL literal hay metadata tùy ý. Stack thô, header và đối tượng payload không được adapter chuyển tiếp.

## Adapter thông báo Titan tùy chọn {#optional-titan-notification-adapter}

Các tích hợp dành riêng cho từng trình nhắn tin được tách riêng có chủ đích. Cầu nối phổ quát sử dụng tầng truyền tải `titan-notifications` đã cấu hình, cùng hàng đợi, chính sách thử lại và DLQ của nó. Nó không tạo ra engine phân phối cạnh tranh nào và không gửi gì cho đến khi được kết nối và gọi một cách tường minh.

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

Đăng ký consumer trước khi phát hành thông điệp. Thông điệp sử dụng loại `operational.diagnostic` và metadata `schemaVersion: 1`. Kênh mặc định là `diagnostics.operational`; các sự kiện mức critical/error yêu cầu độ ưu tiên urgent/high. Cơ chế chống trùng lặp sử dụng định danh sự kiện và trạng thái chuyển đổi với cửa sổ truyền tải 24 giờ. Hãy tái sử dụng cùng một định danh qua các lần thử lại. Việc phân phối ngoài cửa sổ đó có thể bị trùng lặp, và bên nhận phải đảm bảo tính lũy đẳng (idempotent). Biên nhận đã vào hàng đợi chỉ xác nhận phía broker. Việc xác nhận của consumer, các lần thử lại và xử lý DLQ mới quyết định quá trình phân phối tiếp theo; không có cam kết chính xác một lần (exactly-once) từ đầu đến cuối nào được đưa ra.

`DiagnosticDeliveryError` có nghĩa là không có consumer hoặc lượt phát hành chưa được xác nhận. Một luồng thất bại sẽ làm từ chối toàn bộ quá trình fan-out, ngay cả khi các luồng khác đã chấp nhận. Hãy thử lại với cùng định danh sự kiện: các luồng đã xác nhận sẽ loại bỏ trùng lặp cho lần thử lại, trong khi các luồng thất bại có thể tiếp nhận nó. Lỗi Redis và các xác nhận không hợp lệ không bao giờ được tính là bản sao trùng lặp. Nguyên nhân từ tầng truyền tải được giữ lại kèm theo che giấu thông tin xác thực, bao gồm cả trường hợp error observer thất bại song song với quá trình phát hành. Điều này cho phép producer bền vững hiện có giữ lại bản ghi đang chờ xử lý cho đến khi tất cả các luồng khớp đều xác nhận sự kiện.

Các khóa chống trùng lặp tường minh giữ nguyên dấu câu thông qua mã hóa phần trăm (percent encoding). Khi nâng cấp, các khóa trước đây từng bị thay thế bằng dấu gạch dưới sẽ bắt đầu một cửa sổ chống trùng lặp mới trên broker. Tính lũy đẳng của consumer phải bao phủ các lần thử lại đi qua ranh giới triển khai đó.

## Kết nối alert outbox hiện có của Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` chuyển đổi payload của `monitoring.alertSink` sang hợp đồng dùng chung. Hãy gọi hàm này từ phương thức được công khai và cấu hình làm alert sink của bạn. Nó giữ nguyên các định danh ổn định qua các lần thử lại và tạo ra các định danh sự kiện kích hoạt/đã giải quyết (firing/resolved) riêng biệt.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Alert outbox hiện chuyển giao các chuyển đổi cảnh báo nghiêm trọng tới các sink đã cấu hình. Adapter này không tự động chuyển tiếp mọi dòng nhật ký hay các finding lúc chạy. Dấu thời gian của nó ghi nhận thời điểm tiếp nhận tại adapter; định danh cảnh báo gốc vẫn khả dụng để đối chiếu tương quan. Định tuyến trình nhắn tin, thông tin xác thực, chính sách người nhận và cơ chế leo thang cảnh báo là trách nhiệm riêng mà phía consumer cần bổ sung.

## Danh sách kiểm tra chèn lỗi {#failure-injection-checklist}

Kiểm thử các trường hợp bị từ chối truy cập, cơ sở dữ liệu không thể kết nối, lỗi rollback, thiếu alert consumer, trình xử lý sự kiện bị từ chối và khả năng khôi phục sau mỗi lỗi tạm thời. Kiểm tra nguyên nhân gốc, trạng thái sức khỏe và mã thoát, sau đó xác minh rằng các lần thử lại không lặp lại những hiệu ứng đã commit. [Các đảm bảo di trú dữ liệu](migrations.md) mô tả các ranh giới giao dịch và checksum được sử dụng bởi mọi tầng của framework.


## Cạn kiệt lưu trữ và quyền sở hữu thực thi {#storage-exhaustion-and-execution-ownership}

Một thao tác ghi trạng thái chạy nền thất bại sẽ được ghi nhận ngay lập tức và được giữ lại bởi tiến trình sở hữu thường trú (resident owner). Nó không trở thành lỗi promise rejection chưa được xử lý. Các snapshot của owner báo cáo số lần ghi đang chờ, số lần ghi thất bại và lỗi lưu trữ hiện tại; `execution.state-persistence` cung cấp cùng thông tin finding này trong phần kiểm tra sức khỏe của CLI và Console. Một snapshot **đầy đủ** thành công sau đó hoặc thao tác xóa sạch trạng thái có thể khôi phục độ bền trạng thái hiện tại. Cho đến lúc đó, thao tác đẩy trạng thái (state flush) của owner sẽ từ chối và việc tắt sạch sẽ không thể được chứng nhận.

Chỉ báo sức khỏe `log-sinks` báo cáo các lỗi ở đích lưu trữ backend và các khoảng trống byte (byte gaps). `execution.log-sinks` báo cáo bằng chứng tương đương của tiến trình sở hữu thường trú. Các journal đang khỏe mạnh vẫn tiếp tục nhận bản ghi khi một đích khác bị đầy. Các lần ghi thành công sau đó không xóa đi các byte chưa được xác nhận hoặc bị rơi trước đó, và nội dung lỗi truyền tải tùy chỉnh được loại khỏi phản hồi sức khỏe. Hãy kiểm tra dung lượng sink và các journal được giữ lại trước khi đưa ra khẳng định về tính đầy đủ của dữ liệu lịch sử.

Chỉ riêng mã thoát bằng 0 của backend không chứng minh được rằng nền tảng đã tắt có chủ đích. Khi owner không còn, tiến trình giám sát (supervisor) yêu cầu biên nhận `clean:true` khớp với PID owner mà nó quan sát được và lần khởi động hiện tại của máy chủ trước khi thoát ở trạng thái đã dừng. Biên nhận bẩn, thiếu hoặc cũ sẽ giữ guardian ở trạng thái bị chặn kèm lý do cần đối soát; nó không bao giờ khởi chạy một owner khác đè lên các tiến trình ứng dụng còn sống. Nếu tệp trạng thái riêng của supervisor không thể ghi được, trạng thái nội bộ của nó sẽ giữ lại lỗi lưu trữ đó trong bộ nhớ.

Trên các managed master có `storageRoots` ảo, `ControllerMetricsStorage` bảo vệ phần dự trữ của máy chủ bằng cách trì hoãn các thao tác ghi chỉ số PostgreSQL khi xuống dưới ngưỡng dự trữ `1/16` (trong khi vẫn duy trì các lượt quét lưu giữ) và điều tiết các gauge định kỳ lặp lại (`sampledOut` so với `droppedSamples`; xem [bảo vệ phần dự trữ máy chủ ảo](./observability.md#virtual-host-reserve-protection)). Các bộ lập lịch lô tin cậy được hỗ trợ bởi [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) phát sinh `StorageJournalFullError` (`reason: 'limit' | 'storage'`) khi đạt tới hạn ngạch journal hoặc giới hạn slot, giữ lại các đặt chỗ có phiên bản ở trạng thái sẵn sàng qua các lần từ chối dung lượng cho đến khi rút lại được xác minh thông qua `declineReady`, công khai `recoverCommitted` cùng với `readObligation` và `readClaim` chỉ đọc (cho các phê duyệt `storage-job/2` có bằng chứng) trên `TrustedJournal`, đối soát các lần gửi bị gián đoạn qua `reconcile(id)` trên handle `bindStorageJob(...)` mà không cấp đặt chỗ mới, và gắn các worker tin cậy chuyên dụng thông qua `@omnitron-dev/omnitron/storage-bootstrap`.
