---
id: "vi/omnitron/diagnostics"
slug: "/vi/docs/omnitron/diagnostics"
title: "Chẩn đoán vận hành"
description: "Diễn giải kết quả chẩn đoán, truy vết bằng chứng và xác minh quá trình khôi phục trong CLI hoặc Console."
locale: "vi"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "59724bdd14c9901b"
---

# Chẩn đoán vận hành {#operational-diagnostics}

Một kết quả chẩn đoán phải cho biết điều gì đã thất bại, điều gì đã được quan sát thấy và điều gì có thể khôi phục dịch vụ. Omnitron sử dụng cùng một hợp đồng phát hiện sự cố (finding contract) trong các lệnh, trạng thái vận hành (runtime health) và các bộ chuyển đổi thông báo. Ghi nhận sự cố không đồng nghĩa với đã khôi phục, và việc broker tiếp nhận thông điệp không đồng nghĩa với việc một người nào đó đã nhận được thông báo.

`doctor` kiểm tra toàn bộ lược đồ cơ sở dữ liệu nội bộ, bao gồm bảng `metrics_samples` của Titan. Kiểm tra kiểu dữ liệu thông thường xác minh rằng danh sách bảng bắt buộc bao gồm cả các bảng kế thừa từ module cũng như các bảng riêng của Omnitron. Một bảng metrics bị thiếu là một phát hiện lỗi cơ sở dữ liệu, chứ không phải một biểu đồ trống bình thường.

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

`doctor --volumes-only` kiểm tra các volume đã gắn trên máy chủ theo yêu cầu (nhóm theo dấu vân tay socket, thiết bị và ID hệ thống tệp, đồng thời gắn cờ `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` và `infra.health-probe`), trong khi `--compare-volumes <file>` so sánh sự khác biệt với một bản chụp volume đã lưu (`infra.volume-comparison`).

Phần chẩn đoán node của Console hiển thị cùng các chỉ báo tình trạng như CLI. Chỉ báo `runtime-diagnostics` lưu giữ các lỗi runtime chưa được giải quyết. Mở rộng mục **Bằng chứng và khôi phục** để xem nguyên nhân, số lần xuất hiện và các bước tiếp theo; liên kết nhật ký vẫn giữ nguyên node đang chọn. Việc chuyển đổi node sẽ xóa ngay các số liệu đọc của node trước đó. Hộp thoại hiển thị trạng thái đang tải cho đến khi node được chọn phản hồi, và một yêu cầu cũ hơn không thể ghi đè lên kết quả kiểm tra mới hơn.

| Ranh giới lỗi | Bằng chứng và phản hồi |
| --- | --- |
| Tiến trình ứng dụng | Titan phân loại các lỗi vận hành và kiểm soát quá trình tắt; Omnitron giám sát trạng thái tiến trình và thu thập nhật ký |
| Tiến trình daemon | Các rejection chưa được xử lý, exception chưa được bắt và lỗi khởi động tạo ra các chẩn đoán có cấu trúc và đã được ẩn thông tin nhạy cảm |
| Tác vụ theo lịch | Dọn dẹp phiên, metrics, đánh giá cảnh báo, heartbeat của fleet, xoay vòng nhật ký và sao chép dữ liệu giữ trạng thái lỗi cho đến khi có một lần chạy thành công |
| Thành phần phụ thuộc khởi động | Migration thất bại, thiếu đăng ký bộ lập lịch, telemetry, trace và bầu chọn leader vẫn hiển thị trong trạng thái tình trạng |
| Cơ sở dữ liệu | Truy vấn bị từ chối, nguyên nhân lồng nhau, mã trình điều khiển, lỗi giao dịch/rollback và tính toàn vẹn của migration vẫn có thể phân biệt được |
| Trình quan sát sự kiện | Các lỗi async thông thường và wildcard truyền tới bên gọi; lỗi trình quan sát vòng đời thông báo làm suy giảm tình trạng mà không gửi lại các thông điệp đã chuyển phát |
| Chuyển phát cảnh báo | Outbox cảnh báo hiện có giữ lại các chuyển đổi trạng thái đang chờ và ghi nhận lỗi chuyển phát, bao gồm cả trường hợp thiếu consumer |
| Kênh truyền thông báo | Bộ chuyển đổi chẩn đoán phân biệt giữa đã vào hàng đợi, trùng lặp, consumer không khả dụng và phát hành thất bại |

Tình trạng runtime là một bản chiếu giới hạn (bounded projection) của tiến trình daemon này, không phải một kho lưu trữ sự kiện bền vững thứ hai. Nó lưu giữ tối đa 100 mã chẩn đoán đang hoạt động và đếm số lần lặp lại. Nhật ký của daemon mới là bản ghi bền vững. Các bản ghi bị loại bỏ được báo cáo là vùng phủ bản chiếu bị mất; việc khởi động lại sẽ xóa trạng thái cục bộ của tiến trình, không xóa nhật ký. Các lỗi chưa được xử lý không tự động được tuyên bố là đã khôi phục. Các tác vụ định kỳ chỉ xóa phát hiện lỗi của chính chúng sau lần thực thi thành công tiếp theo.

Ranh giới stderr khẩn cấp sử dụng cơ chế ghi đồng bộ gốc (native synchronous writes). Một đĩa đầy, pipe đã đóng hoặc descriptor không thể ghi không thể phát ra lỗi luồng chưa được xử lý và làm chấm dứt tiến trình sở hữu trong khi nó đang báo cáo một lỗi khác. Các lần ghi thất bại giữ lại số lần, lỗi cuối cùng và dấu thời gian trong trạng thái `runtime-diagnostics`, ngay cả sau khi phát hiện ban đầu đã được giải quyết. Các bản ghi này nằm trong bộ nhớ giới hạn; bộ nhớ lưu trữ không khả dụng đồng nghĩa với việc chúng không được ghi nhận bền vững. Lần thử xuất dữ liệu thành công tiếp theo sẽ xóa lỗi xuất hiện tại, trong khi số lần thất bại vẫn được giữ nguyên. Tình trạng sink nhật ký của Titan và nhật ký bền vững (durable log journal) tự báo cáo các lỗi bất đồng bộ và xác nhận commit của riêng chúng; việc chấp nhận một lời gọi ghi nhật ký không chứng minh được tính bền vững.

Trình giám sát tiến trình quan sát các exception mà không thay thế chính sách tắt của Titan. Một exception nghiêm trọng không trở nên an toàn chỉ vì đã được ghi nhật ký. Trạng thái khỏe mạnh cũng không chứng minh được tính đúng đắn của ứng dụng: hãy đăng ký các kiểm tra tình trạng theo miền nghiệp vụ và giám sát mức độ bao phủ của chúng. Các daemon cũ hơn không có chỉ báo runtime sẽ xuất hiện dưới dạng vùng phủ chưa được kiểm tra trong `doctor`.

## Máy chủ đang chạy bị hỏng đĩa {#host-storage-health}

*Khả dụng từ Omnitron 0.4.15.*

Một máy chủ vẫn có thể tiếp tục trả lời yêu cầu sau khi mất một bên của mảng mirror hai đĩa. Đĩa còn lại vẫn phục vụ việc đọc và ghi, nhưng thêm một sự cố nữa có thể làm toàn bộ mảng ngừng hoạt động. Biểu đồ dung lượng trống hoặc kiểm tra tình trạng ứng dụng thành công không thể cho bạn biết còn lại bao nhiêu bản sao của dữ liệu.

Mỗi daemon Linux đọc thông tin kiểm kê lưu trữ nhân hệ điều hành của riêng nó theo chu kỳ giám sát. Quy tắc tích hợp **Lưu trữ Linux bị suy giảm** mở một cảnh báo nghiêm trọng ngay khi xác nhận lỗi đầu tiên. Đối với một mirror RAID1, ba quan sát sau đây có thể xuất hiện trong cùng một sự cố.

| Quan sát từ nhân | Diễn giải cho người vận hành |
| --- | --- |
| `md0` báo cáo `degraded=1` và một trong hai thành viên đang đồng bộ | Mirror đã mất tính dự phòng. |
| `nvme1` báo cáo `state=dead` | Linux không còn có thể sử dụng bộ điều khiển đó nữa. |
| `nvme1n1` báo cáo `sectors=0` | Namespace hiện không cung cấp dung lượng khả dụng nào. |

Mở **Cảnh báo** để xác định node đang báo cáo. Với quyền đọc hệ thống, **Kiểm tra lưu trữ** đưa bạn trực tiếp đến tab **Lưu trữ** của máy chủ đó. Sử dụng `omnitron --json system --node <node-id>` để lấy cùng dữ liệu đó qua mesh đã xác thực. Lỗi từ nhân hệ điều hành xác định các thiết bị bị ảnh hưởng. Kỹ thuật viên phần cứng có thể dùng các quan sát đó để phân biệt ổ đĩa hỏng với các sự cố ở khe cắm, bộ điều khiển hoặc nguồn điện.

Các mẫu lặp lại sẽ cập nhật cùng một sự cố. Một node bị mất kết nối, một thiết bị không thể đọc hoặc một mirror vẫn đang dựng lại không thể xác nhận đã khôi phục. Một khi daemon quan sát thấy các thiết bị bị ảnh hưởng hoặc các mirror liên quan của chúng đã phục hồi, nó sẽ ghi nhận một chuyển đổi đã giải quyết. Daemon nguồn chuyển phát các chuyển đổi nghiêm trọng thông qua sink cảnh báo đã cấu hình. Controller hiển thị sự cố khi node đồng bộ hóa. Hãy cập nhật controller trước, sau đó đến các node được giám sát. Các daemon cũ hơn có thể báo cáo dung lượng trống mà không báo cáo tình trạng phần cứng.

## Tiến trình, tình trạng và điều kiện tiên quyết khi khởi động {#process-health-and-start-prerequisites}

`stack list`, `stack status` và Console hiển thị vòng đời tiến trình tách biệt với tình trạng ứng dụng. **Đang chạy** có nghĩa là các tiến trình kỳ vọng được quan sát thấy đang trực tuyến; điều đó không chứng minh các kiểm tra miền nghiệp vụ của chúng đã vượt qua. **Khỏe mạnh**, **Cảnh báo tình trạng**, **Không khỏe mạnh** và **Không rõ tình trạng** mô tả các kiểm tra đó. Một ứng dụng bị dừng có chủ đích sẽ có tình trạng **Không chạy**, thay vì một lỗi thăm dò bịa đặt.

Chi tiết stack bảo toàn thông tin ứng dụng, node vật lý và các kiểm tra thất bại hoặc cảnh báo. Một replica khỏe mạnh không thể che giấu một replica chưa được quan sát trên một node khác. Các phép đo bị thiếu và các lượt đọc từ owner/node bị lỗi vẫn giữ trạng thái không rõ. Các trình đọc stack cục bộ đồng thời dùng chung một quan sát của owner, và một tiến trình bị thay thế trong lượt đọc đó không thể kế thừa tình trạng của tiến trình trước đó. CLI và Console sử dụng cùng một kết quả đọc thông qua `stackHealthReading` và `healthLabel` từ `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Điều kiện tiên quyết khi khởi động** (`stack diagnose`) là một bước kiểm tra trước (preflight) riêng biệt, chỉ đọc: nó giải thích những gì việc khởi động sẽ yêu cầu hoặc thay đổi. Nó không khởi động ứng dụng và không thể xác lập tình trạng của một lần khởi chạy trong tương lai.

## Quyền sở hữu hạ tầng của stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` và chẩn đoán stack của Console kiểm tra thẩm quyền cấp phát trước khi kiểm tra các dịch vụ được suy luận. Đối với quyền sở hữu hạ tầng `controller` và `external`, **Quyền sở hữu hạ tầng** giải thích bên nào sở hữu việc cấp phát/migration và **Kết nối ứng dụng** vẫn ở trạng thái **không rõ** cho đến khi khả năng truy cập endpoint, thông tin xác thực và lược đồ thực sự được kiểm tra. Node không tạo ra cơ sở dữ liệu hoặc container thay thế để làm cho kết quả đọc đó chuyển sang xanh. Các khai báo hạ tầng xung đột hoặc thiếu liên kết nguồn controller sẽ chặn quá trình chẩn đoán với một lý do cấu hình. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership).

## Kết nối RPC và nhân bản {#rpc-connection-and-replication}

Chạy `omnitron node check <id>` hoặc mở **Nodes → Diagnostics**. Cả hai đều sử dụng cùng một kết quả đo kết nối. Một ứng dụng đang chạy, một máy có thể kết nối qua SSH và một phiên RPC đã xác thực đang hoạt động là những quan sát tách biệt nhau.

Các chế độ xem stack và release báo cáo **Inventory observed** hoặc **Inventory unavailable**. Trạng thái sau có nghĩa là controller không thể đọc được quyền sở hữu ứng dụng; điều này không chứng minh máy chủ hay lớp truyền tải đang ngoại tuyến. Cấu trúc liên kết giữ nguyên node đó là **unknown**, và `stack status` báo cáo danh mục tài nguyên của nó là **unobserved**. Hãy dùng công cụ chẩn đoán node để phân biệt lỗi kết nối với trường hợp chủ sở hữu tiến trình không khả dụng; quá trình nhân bản vẫn có thể duy trì hoạt động ngay cả khi danh mục ứng dụng không khả dụng.

| Quan sát | Ý nghĩa và bước tiếp theo |
| --- | --- |
| Kết nối trực tiếp / qua SSH (Connected directly / through SSH) | Có nhịp tim RPC gần đây và thông tin xác thực dịch vụ đã được kiểm chứng; hãy kiểm tra nhân bản riêng |
| Đang mở / đang xác thực (Opening / authenticating) | Quá trình thiết lập kết nối đang diễn ra |
| Đã ngắt kết nối / đang thử lại (Disconnected / retrying) | Đọc lỗi truyền tải, lỗi dọn dẹp, thời điểm thử lại tiếp theo và số lần thử |
| Nhịp tim cũ (Stale heartbeat) | Chưa rõ khả năng kết nối hiện tại; một lần ping thành công trước đây không phản ánh tình trạng hiện tại |
| Đang bắt kịp (Catching up) | Quá trình truyền tải đang hoạt động, nhưng mục chờ lâu nhất đã tồn tại ít nhất 60 giây |
| Truyền tải đang hoạt động, không có tuổi hàng đợi (Delivery active, age unavailable) | Node phiên bản cũ có báo cáo xác nhận nhưng không thể chứng minh tuổi hàng đợi; hãy nâng cấp node đó để kiểm chứng độ trễ |
| Nhân bản bị trễ (Replication behind) | Có các mục đang chờ và không có xác nhận nào đến trong suốt 60 giây |
| Nhân bản gặp lỗi (Replication failing) | Kiểm tra lỗi đọc, tiếp nhận (ingestion) hoặc xác nhận được báo cáo; các mục trong hàng đợi vẫn đang chờ xử lý |
| Nhân bản không xác định (Replication unknown) | Không có kết nối đã xác thực gần đây hoặc dữ liệu đo nhân bản mới nào khả dụng |

Node master thường thực hiện kéo dữ liệu (pull) mỗi 15 giây. **Đã đồng bộ (In sync)** có nghĩa là hàng đợi trống. **Theo kịp (Keeping up)** đòi hỏi cả xác nhận gần đây lẫn mục chờ lâu nhất có tuổi dưới 60 giây. Chỉ riêng một xác nhận mới không thể chứng minh điều này: một lượng tồn đọng lớn từ trước vẫn có thể đang trong quá trình bắt kịp. Các node cũ hơn không có bằng chứng về tuổi hàng đợi sẽ hiển thị **truyền tải đang hoạt động, không có tuổi hàng đợi (delivery active, queue age unavailable)**, thay vì trạng thái đồng bộ màu xanh. Chi tiết chẩn đoán bao gồm `oldestPendingAgeMs`, `lastSyncAgeMs` cục bộ của node (để tránh sai lệch đồng hồ hệ thống), và `deliveryRatePerSecond` trong cửa sổ trượt 60 giây, bao gồm cả thời gian nhàn rỗi. Chỉ những hàng mới được xác nhận mới được tính vào tiến độ; các xác nhận trùng lặp không làm mới tiến độ. Lỗi đọc cơ sở dữ liệu được lan truyền dưới dạng không khả dụng (unavailable), tuyệt đối không hiển thị thành hàng đợi trống. Trường `connected` cũ của slave đại diện cho kênh đẩy (push channel) tùy chọn của nó và không phải là bằng chứng cho quá trình nhân bản do master điều phối. Một yêu cầu trạng thái thất bại sẽ được hiển thị là **unavailable** kèm theo lý do.

Bộ chuyển tiếp dữ liệu đo từ xa (telemetry relay) tùy chọn có quan sát tường minh riêng, được CLI và Console diễn giải đồng nhất thông qua `relayReading(data)` từ `@omnitron-dev/omnitron/relay-reading`. Một controller sử dụng bộ tổng hợp cơ sở dữ liệu cục bộ sẽ báo cáo **local database** mà không yêu cầu lớp truyền tải từ xa. Một relay đã dừng, thiếu đích đến, lỗi truyền tải hoặc các mục bị rớt vẫn hiển thị rõ ràng. Các worker báo cáo **not applicable** vì log và metric của chúng sử dụng outbox nhân bản bền vững; hãy kiểm tra bằng chứng xác nhận của nó ở phần trên. Đây là phản hồi tường minh từ node, không bao giờ là suy đoán từ một lỗi thiếu dịch vụ. Các node cũ hơn chưa có hợp đồng này, xác thực thất bại và đọc thất bại vẫn giữ trạng thái **unavailable** kèm lý do, không tự tạo bộ đếm mất mát bằng 0 giả tạo.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Các sự kiện ngắt kết nối của Netron và lỗi nhịp tim kích hoạt kết nối lại với cơ chế backoff từ 5 giây đến 2 phút. Quá trình dọn dẹp peer và đường hầm SSH chạy độc lập và có giới hạn thời gian tổng hợp là 5 giây, nhờ vậy một thao tác đóng bị treo không thể vô hiệu hóa việc thử lại. Kết nối thay thế sẽ thực hiện xác thực lại từ đầu. `authenticated` chỉ trở thành true sau khi peer đó chấp nhận thông tin xác thực dịch vụ, và được đặt lại khi ngắt kết nối. Phản hồi từ peer cũ không thể ghi đè trạng thái của kết nối mới hoặc xác nhận công việc mới. Các thao tác RPC không được phát lại (replay) một cách ngầm định; chỉ những thao tác lũy đẳng (idempotent) và được đánh dấu cho phép thử lại tường minh mới tham gia cơ chế thử lại.

`OmnitronNodes.getMeshStatus()` bao gồm `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` và `lastPullAt`. Các dấu thời gian này mô tả những quan sát tại thời điểm ghi nhận, không phải sự đảm bảo giữa các lần thăm dò. Console làm mới hộp thoại chẩn đoán đang mở mỗi 5 giây và tạm dừng gửi yêu cầu khi hộp thoại bị ẩn hoặc đang bận.

## Dịch vụ classic và công việc đã hoàn thành {#classic-services-and-completed-work}

Các ứng dụng được khởi chạy thông qua `script` phải khai báo `readiness` trong mục cấu hình ecosystem của chúng. Nếu không có khai báo này, chúng sẽ giữ trạng thái `degraded` với lý do `readiness_not_configured`: chỉ riêng `online` không chứng minh được trạng thái sẵn sàng. Các ứng dụng bootstrap gốc sử dụng `hooks.onHealthCheck`; các probe HTTP tùy chọn có thể bổ sung thêm cho kết luận đó.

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

Một HTTP probe yêu cầu mã trạng thái kỳ vọng (mặc định là 200), từ chối chuyển hướng (redirect) và tùy chọn đối chiếu chính xác các trường JSON ở cấp cao nhất. Cơ chế này kiểm tra một hợp đồng đã khai báo, không kiểm tra toàn bộ các thao tác nghiệp vụ. Hãy dùng `/` không kèm `expect` cho frontend; dùng các trường nghiệp vụ cho dịch vụ. Phản hồi bị giới hạn tối đa 64 KiB; thông tin chẩn đoán không bao giờ chứa nội dung phản hồi hay chuỗi truy vấn URL. Thông tin xác thực nhúng trong URL sẽ bị từ chối.

Đối với một background worker dạng classic, hãy khai báo một probe `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Hãy báo cáo **sau khi công việc thực tế đã hoàn thành**, không báo cáo theo một bộ đếm thời gian tách rời khỏi công việc đó:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Các lỗi nên xuất trạng thái `unhealthy` kèm tên các bước kiểm tra bị lỗi và gợi ý khắc phục. Một báo cáo `degraded` ban đầu có thể giải thích rằng chu kỳ đầu tiên vẫn đang chờ hoàn tất. Hãy chờ (await) mỗi lần ghi; hàm trợ giúp sẽ thay thế nguyên tử một tệp có chế độ 0600. Ngoài trình giám sát (supervisor) khi không có đường dẫn báo cáo được cấu hình, thao tác này không làm gì (no-op). Không có nhịp tim khỏe mạnh tự động nào. Hãy đặt giới hạn độ tươi mới đủ bao gồm thời gian xử lý thực tế cộng thêm khoảng nghỉ bình thường; một báo cáo bị thiếu, quá hạn, sai định dạng hoặc mang dấu thời gian ở tương lai sẽ làm kiểm tra sẵn sàng thất bại.

Omnitron truyền `OMNITRON_HEALTH_FILE` (được phân giải theo `cwd` của ứng dụng) và một `OMNITRON_RUN_ID` mới cho mỗi lần khởi chạy classic. Các wrapper phải kế thừa những biến môi trường này. Báo cáo từ một lần khởi chạy trước đó sẽ bị từ chối. Các ngôn ngữ khác có thể xuất nguyên tử cùng một hợp đồng JSON UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` là thời gian Unix tính bằng mili-giây tại thời điểm hoàn thành; hãy sử dụng thời gian thực tế, không dùng giá trị ví dụ này. Báo cáo chấp nhận từ 1–32 mục kiểm tra có tên và kích thước tối đa 64 KiB. Symlink và các tệp đặc biệt sẽ bị từ chối. Một lỗi tổng thể không thể bị che giấu bởi các mục kiểm tra đạt yêu cầu. Các worker dùng bootstrap sử dụng health hook của Titan thay vì tệp heartbeat.

Các phép đo được thực hiện theo nhu cầu bởi những trình đọc sức khỏe. Các lượt đọc đồng thời dùng chung một lần probe; kết quả được lưu vào bộ nhớ đệm trong khoảng `intervalMs` (mặc định 5 giây). Khi cấu hình thay đổi hoặc có lần khởi chạy mới, bộ nhớ đệm đó sẽ bị vô hiệu hóa. Các chuyển đổi trạng thái tạo ra sự kiện log daemon `application.readiness.changed`. Lệnh CLI `health`, các probe `health-check` đã khai báo và Console đều sử dụng chung các phép đo này. Sau khi thêm khai báo heartbeat, hãy khởi động lại worker tương ứng để nhận các biến kênh báo cáo.

### Bản phát hành bất biến {#immutable-releases}

Người vận hành có thể bổ sung kiểm tra sẵn sàng qua HTTP mà không cần chỉnh sửa bản phát hành đã cài đặt. Trong `~/.omnitron/config.json` của node, `applicationReadiness` ánh xạ chính xác tên ứng dụng đầy đủ tới cùng hợp đồng probe đó. Ví dụ:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Hãy gộp trường này vào cấu hình daemon hiện có; không ghi đè các thiết lập khác. Việc khởi động lại daemon có kiểm soát sẽ kích hoạt cấu hình này. Ký tự đại diện (wildcard) và việc chèn heartbeat đều bị từ chối. Đây là phương án dự phòng khi ứng dụng chưa có khai báo readiness; khai báo thuộc về chính ứng dụng luôn được ưu tiên hơn. Kiểm tra sức khỏe nghiệp vụ gốc luôn được bảo toàn. Một bản phát hành ứng dụng mới nên tự khai báo hợp đồng của riêng mình, cho phép gỡ bỏ cấu hình dự phòng này của người vận hành trong quá trình triển khai thông thường.

## Trạng thái container và ý định của stack {#container-state-and-stack-intent}

Chỉ báo Docker đọc thông tin từ Docker và sổ đăng ký stack cục bộ. Các container thuộc một stack cục bộ đang bật hoặc đang chạy là bắt buộc: container bị thiếu hoặc đã dừng sẽ làm kiểm tra sức khỏe thất bại. Các healthcheck ở trạng thái không khỏe mạnh hoặc đang khởi động vẫn hiển thị rõ ràng. Một container đã dừng sạch sẽ thuộc một stack cục bộ đã biết là bị vô hiệu hóa sẽ được báo cáo là ngừng hoạt động có chủ đích; kết quả healthcheck lỗi cũ của nó không bị coi là lỗi hiện tại. Cơ chế này không bao giờ tự khởi động, xóa hoặc tạo lại container. Một container đã dừng nhưng bị loại khỏi **danh mục reconciler hiện tại** của stack đang hoạt động sẽ được báo cáo là đã nghỉ hưu (retired). Chỉ riêng tên stack trùng khớp không thể chứng minh container đã retired. Một container đã retired nhưng vẫn đang chạy sẽ vẫn là cảnh báo, và việc thiếu các container bắt buộc vẫn dẫn đến trạng thái thất bại.

Quyền sở hữu không xác định là một cảnh báo, không phải bằng chứng cho thấy container là dư thừa. Cấu hình chưa được nạp, các stack chưa đăng ký và lỗi đọc trạng thái mong muốn vẫn được giữ nguyên trạng thái tường minh. Hãy kiểm tra cấu hình dự án, quá trình khởi động stack và log container trước khi thay đổi ý định cấu hình. Việc Docker không khả dụng sẽ làm chỉ báo này thất bại ngay cả khi trạng thái reconciler trong bộ nhớ đệm trước đó báo đã sẵn sàng. Tất cả các lý do lỗi xảy ra đồng thời đều được giữ lại đầy đủ.

## Mức độ sẵn sàng nghiệp vụ {#domain-readiness}

Trạng thái tiến trình và mức độ sẵn sàng trả lời những câu hỏi khác nhau. `online` có nghĩa là tiến trình đang được giám sát vẫn đang chạy. Một worker có vòng lặp sự kiện hoạt động bình thường vẫn có thể không ghi nhận được dữ liệu hoặc không hoàn thành được thao tác nghiệp vụ của nó.

Hãy triển khai `hooks.onHealthCheck(app)` trong phần bootstrap và trả về hợp đồng `AppHealthAnswer` công khai:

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

Hãy nêu rõ tên thành phần phụ thuộc hoặc luồng dữ liệu gặp lỗi. Bao gồm mã lỗi ổn định, điều kiện quan sát được, tác động lên dịch vụ và bước kiểm tra hữu ích tiếp theo. Trả về các thông tin này trong `checks[].message`; một đối tượng `details` riêng tư sẽ không được chuyển tiếp dưới dạng các mục kiểm tra chẩn đoán. Daemon sẽ gắn tiền tố tên ứng dụng/tiến trình và đưa chính các thông điệp đó tới `omnitron health <app>` cũng như chế độ xem sức khỏe ứng dụng trên Console.

- Kiểm tra công việc thực sự thành công và độ tươi mới của dữ liệu, không chỉ kiểm tra kết nối đơn thuần. Redis có thể phản hồi `PING` trong khi vẫn từ chối lệnh ghi vì OOM; một bộ thu thập có thể nhận sự kiện mà không commit bất kỳ sự kiện nào trong số đó.
- Tính đến mọi luồng dữ liệu bắt buộc. Kết quả bị thiếu, chu kỳ quá hạn và câu trả lời không đọc được không bao giờ được trở thành khỏe mạnh thông qua một danh sách rỗng hoặc trạng thái mặc định.
- Bảo toàn kết luận lỗi của worker khi chuyển đổi một cấu trúc sức khỏe cũ. Không nâng cấp nó thành khỏe mạnh chỉ vì bộ chuyển đổi không xác định được nguyên nhân.
- Ghi log các lần chuyển trạng thái lỗi và phục hồi bằng logger có cấu trúc của Titan. Bao gồm định danh tài nguyên và bằng chứng, lược bỏ các lượt thăm dò khỏe mạnh không thay đổi, đồng thời tránh ghi bí mật và payload yêu cầu thô.
- Chỉ khôi phục trạng thái khỏe mạnh sau khi công việc bắt buộc đã thành công. Việc kết nối lại một nguồn dữ liệu có thể khiến một cửa sổ dữ liệu bị thiếu hụt trong vài phút; hãy giữ nguyên giải thích đó cho đến khi cửa sổ dữ liệu sử dụng được. Không xóa bằng chứng lỗi hoặc tự bịa ra dữ liệu bị thiếu.

Để tổng hợp các bước kiểm tra nghiệp vụ đã hoàn thành thành một `AppHealthAnswer` duy nhất mà không cần chạy lại các probe (đồng thời vẫn bảo toàn các lỗi không nghiêm trọng được dung thứ), hãy sử dụng `aggregateAppHealth(checks, { running, nonCritical })` được export từ `@omnitron-dev/omnitron/health`.

Để xác minh các bảng, cột và khóa ngoại PostgreSQL bắt buộc trong quá trình khởi động mà không kéo theo runtime của daemon Omnitron, hãy import trình kiểm tra lược đồ độc lập từ `@omnitron-dev/omnitron/readiness` (được re-export từ `@omnitron-dev/titan-database/readiness`):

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

Đối với các thử nghiệm đã đăng ký, hãy đặt các bộ chuyển đổi chẩn đoán bên ngoài các artifact worker bất biến. Xác minh các artifact đã ghim trước và sau khi kích hoạt, và chỉ khởi động lại worker bị ảnh hưởng. Quá trình khôi phục vận hành tuyệt đối không được âm thầm tạo ra một bản triển khai mới dưới một định danh thử nghiệm hiện có.

## Giám sát bảo trì bằng cùng một hợp đồng sức khỏe {#supervise-maintenance-with-the-same-health-contract}

Hãy khai báo tác vụ bảo trì hạ tầng dưới dạng một ứng dụng trong hệ sinh thái khi nó cần vòng đời độc lập. Sử dụng Titan Scheduler cho chu kỳ thực thi, ngăn chặn chạy chồng chéo và tắt ứng dụng. Trả về các kiểm tra được đặt tên thông qua `onHealthCheck`, để CLI và Console báo cáo cùng một chính sách, lần thử hoàn tất gần nhất, dung lượng của thành phần phụ thuộc và hành động khôi phục. Chỉ riêng một nhịp kích hoạt của scheduler không phải là bằng chứng cho thấy thao tác đó đã thành công.

Đối với một pipeline stream bền vững, chính sách dọn dẹp an toàn cần cả ranh giới độ tuổi dữ liệu lẫn xác nhận đã xử lý từ mọi consumer group. Hãy kiểm tra vị trí của các group và các mục đang chờ xử lý một cách nguyên tử cùng với thao tác xóa; ranh giới được tính từ lần quan sát trước đó có thể đã lỗi thời. Từ chối dọn dẹp khi thiếu journal consumer bắt buộc. Giới hạn khối lượng công việc trong mỗi chu kỳ và thử lại bằng cách tính lại ranh giới sau khi bị mất phản hồi. Mặc định đặt thành phần bảo trì tái sử dụng ở chế độ quan sát; biến việc xóa chủ động thành một chính sách triển khai tường minh.

Khả năng khôi phục dung lượng phải luôn hoạt động được ngay cả khi các thao tác ghi thông thường bị từ chối. Ví dụ, việc cắt gọn stream nội tuyến gắn liền với `XADD` không thể giải phóng bộ nhớ khi Redis từ chối toàn bộ thao tác ghi với lỗi OOM. Hãy kiểm thử tác vụ dọn dẹp độc lập dưới lỗi thực tế đó, cũng như với các mục đang chờ xử lý, tồn đọng chưa đọc, nhiều consumer và trường hợp consumer được tạo ra giữa thời điểm quan sát và thực thi. Chỉ báo dung lượng phải đọc ngân sách ghi và giữ nguyên trạng thái lỗi cho đến khi công việc hữu ích hoạt động trở lại.

Ghi log các chuyển đổi trạng thái và bản tóm tắt công việc có giới hạn, thay vì mọi lần thăm dò thành công. Hiển thị chế độ chỉ quan sát và trạng thái dọn dẹp bị chặn dưới dạng mức sẵn sàng suy giảm, kèm theo lý do dữ liệu được giữ lại. Tách biệt phần bảo trì khỏi các artifact ứng dụng bất biến khi việc thay đổi chính sách vận hành không được làm thay đổi phần triển khai đã đăng ký của một thử nghiệm. Cũng cần ghi tài liệu về các giới hạn lưu giữ của chính producer; một cơ chế bảo vệ bảo trì không thể cam kết những đảm bảo mạnh hơn toàn bộ pipeline.

## Một hợp đồng độc lập với tầng vận chuyển {#one-transport-independent-contract}

Import từ `@omnitron-dev/omnitron/diagnostics`, hoặc từ `@omnitron-dev/titan/diagnostics` trong một ứng dụng Titan độc lập.

- `DiagnosticFinding`: `id` ổn định, mức độ nghiêm trọng, tiêu đề, bằng chứng và hướng xử lý tùy chọn.
- `DiagnosticEvent`: một finding kèm theo `eventId`, dấu thời gian, nguồn, trạng thái kích hoạt/đã giải quyết và các định danh tương quan/tài nguyên tùy chọn.
- `DiagnosticSink.deliver(event)`: trả về biên nhận đã đưa vào hàng đợi/trùng lặp hoặc từ chối.
- `describeError`: định dạng chuỗi nguyên nhân lồng nhau có giới hạn và an toàn với chu trình, bao gồm `AggregateError` và mã lỗi driver cơ sở dữ liệu. `describeError(error, 0, sensitiveValues)` cũng ẩn các giá trị thông tin xác thực được cung cấp trước khi cắt ngắn thông báo hoặc các nguyên nhân lồng nhau; hãy dùng nó khi lỗi từ tiến trình con có thể chứa thông tin xác thực dưới dạng tham số vị trí.
- `sanitizeDiagnostic`: xác thực hợp đồng, lọc trường theo danh sách cho phép, ẩn các dạng thông tin xác thực phổ biến và giới hạn kích thước văn bản/bằng chứng trước khi gửi đi.

Chỉ gửi các thông tin vận hành thực tế. Việc ẩn thông tin xác thực là một lớp phòng vệ, không phải là sự cho phép để đưa vào nội dung request, dữ liệu cá nhân, giá trị SQL trực tiếp hay metadata tùy ý. Stack thô, header và các đối tượng payload sẽ không được adapter chuyển tiếp.

## Adapter thông báo Titan tùy chọn {#optional-titan-notification-adapter}

Các tích hợp riêng cho từng nền tảng nhắn tin được tách biệt có chủ đích. Cầu nối phổ quát sử dụng một transport `titan-notifications` đã được cấu hình, cùng hàng đợi, chính sách thử lại và DLQ của nó. Nó không tạo ra engine phân phối cạnh tranh nào và không gửi bất kỳ thứ gì cho đến khi được kết nối và gọi một cách tường minh.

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

Hãy đăng ký một consumer trước khi phát hành sự kiện. Các thông điệp sử dụng loại `operational.diagnostic` và metadata `schemaVersion: 1`. Kênh mặc định là `diagnostics.operational`; các sự kiện mức critical/error yêu cầu độ ưu tiên khẩn cấp/cao. Cơ chế chống trùng lặp sử dụng định danh sự kiện và trạng thái chuyển đổi với cửa sổ vận chuyển 24 giờ. Hãy tái sử dụng cùng một định danh qua các lần thử lại. Việc gửi ngoài cửa sổ đó có thể bị trùng lặp, và bên nhận phải đảm bảo tính lũy đẳng. Biên nhận đã vào hàng đợi chỉ xác nhận ở phía broker. Xác nhận từ consumer, cơ chế thử lại và xử lý DLQ sẽ quyết định việc phân phối tiếp theo; không có cam kết exactly-once đầu-cuối nào được đưa ra.

`DiagnosticDeliveryError` có nghĩa là không có consumer hoặc lần phát hành chưa được xác nhận. Một stream bị lỗi sẽ từ chối toàn bộ quá trình fan-out, ngay cả khi các stream khác đã chấp nhận nó. Hãy thử lại với cùng một định danh sự kiện: các stream đã xác nhận sẽ loại bỏ trùng lặp ở lần thử lại, trong khi các stream bị lỗi có thể tiếp nhận nó. Lỗi Redis và các xác nhận không hợp lệ không bao giờ bị tính là bản trùng lặp. Nguyên nhân ở tầng vận chuyển được giữ lại kèm theo việc ẩn thông tin xác thực, bao gồm cả trường hợp một bộ quan sát lỗi gặp sự cố song song với quá trình phát hành. Điều này cho phép một producer bền vững hiện có giữ lại bản ghi đang chờ của nó cho đến khi tất cả các stream khớp đều xác nhận sự kiện.

Các khóa chống trùng lặp tường minh giữ nguyên dấu câu thông qua mã hóa phần trăm. Khi nâng cấp, các khóa trước đây bị thay đổi bằng cách thế dấu gạch dưới sẽ bắt đầu một cửa sổ chống trùng lặp mới trên broker. Tính lũy đẳng của consumer phải bao quát cả các lần thử lại vượt qua ranh giới triển khai đó.

## Kết nối alert outbox Omnitron hiện có {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` chuyển đổi payload của `monitoring.alertSink` sang hợp đồng dùng chung. Hãy gọi hàm này từ phương thức được công khai và cấu hình làm alert sink của bạn. Nó giữ nguyên các định danh ổn định qua các lần thử lại và tạo ra các định danh sự kiện riêng biệt cho trạng thái kích hoạt và đã giải quyết.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Alert outbox hiện tại phân phối các chuyển đổi cảnh báo mức nghiêm trọng tới các sink đã cấu hình. Adapter này không tự động chuyển tiếp mọi dòng log hay các phát hiện thời gian chạy. Dấu thời gian của nó ghi nhận thời điểm tiếp nhận tại adapter; định danh cảnh báo gốc vẫn được giữ lại để đối chiếu tương quan. Định tuyến trình nhắn tin, thông tin xác thực, chính sách người nhận và quy trình leo thang xử lý là trách nhiệm của consumer cần bổ sung riêng.

## Danh sách kiểm tra tiêm lỗi {#failure-injection-checklist}

Hãy kiểm thử các trường hợp bị từ chối quyền truy cập, không thể kết nối cơ sở dữ liệu, lỗi rollback, thiếu consumer cảnh báo, trình xử lý sự kiện bị từ chối và khả năng phục hồi sau mỗi lỗi tạm thời. Kiểm tra nguyên nhân gốc, trạng thái sức khỏe và mã thoát, sau đó xác minh rằng các lần thử lại không lặp lại các hiệu ứng đã được commit. [Đảm bảo di trú dữ liệu](migrations.md) mô tả các ranh giới transaction và checksum được sử dụng bởi mọi tầng của framework.


## Cạn kiệt lưu trữ và quyền sở hữu thực thi {#storage-exhaustion-and-execution-ownership}

Một thao tác ghi trạng thái nền bị lỗi sẽ được ghi nhận ngay lập tức và được tiến trình sở hữu thường trú giữ lại. Nó không trở thành một lỗi promise rejection không được xử lý. Các bản snapshot của owner báo cáo số lượng thao tác ghi đang chờ, số lần ghi thất bại và lỗi lưu trữ bền vững hiện tại; `execution.state-persistence` đưa cùng phát hiện này vào trạng thái sức khỏe trên CLI và Console. Một lần chụp snapshot **toàn phần** hoặc xóa sạch thành công sau đó có thể khôi phục độ bền vững của trạng thái hiện tại. Cho đến lúc đó, thao tác đẩy trạng thái của owner sẽ từ chối và quá trình tắt sạch không thể được chứng nhận.

Chỉ báo sức khỏe `log-sinks` báo cáo các lỗi đích ghi ở backend và các khoảng hụt byte. `execution.log-sinks` báo cáo bằng chứng tương đương của resident owner. Các journal khỏe mạnh vẫn tiếp tục nhận bản ghi khi một đích khác bị đầy. Các lần ghi thành công về sau không xóa đi dữ liệu byte chưa được xác nhận hoặc bị rơi trước đó, và nội dung lỗi vận chuyển tùy chỉnh bị loại khỏi phản hồi sức khỏe. Hãy kiểm tra dung lượng sink và các journal được giữ lại trước khi đưa ra khẳng định về tính đầy đủ lịch sử.

Chỉ riêng mã thoát bằng 0 của backend không chứng minh được một lần tắt nền tảng có chủ đích. Khi owner đã dừng, supervisor yêu cầu một biên nhận `clean:true` khớp với PID của owner mà nó quan sát được và phiên khởi động hiện tại của máy chủ trước khi thoát ở trạng thái đã dừng. Một biên nhận bẩn, bị thiếu hoặc lỗi thời sẽ giữ guardian ở trạng thái bị chặn kèm lý do đối soát; nó không bao giờ khởi chạy một owner khác đè lên các tiến trình ứng dụng còn đang sống. Nếu tệp trạng thái riêng của supervisor không thể ghi được, trạng thái nội bộ của nó sẽ giữ lỗi lưu trữ bền vững đó trong bộ nhớ.

Trên các master được quản lý có `storageRoots` ảo, `ControllerMetricsStorage` bảo vệ phần dung lượng dự trữ của máy chủ bằng cách trì hoãn các thao tác ghi chỉ số PostgreSQL khi dưới ngưỡng dự trữ `1/16` (trong khi vẫn duy trì các lượt quét lưu giữ) và điều tiết các chỉ số đo định kỳ lặp lại (`sampledOut` so với `droppedSamples`; xem [bảo vệ phần dự trữ của máy chủ ảo](./observability.md#virtual-host-reserve-protection)). Các bộ lập lịch lô tin cậy được hậu thuẫn bởi [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) sẽ ném ra `StorageJournalFullError` (`reason: 'limit' | 'storage'`) khi đạt đến hạn mức hoặc giới hạn khe của journal, cung cấp `declineReady` và `recoverCommitted` trên `TrustedJournal`, đồng thời đối soát các lần gửi bị gián đoạn thông qua `reconcile(id)` trên handle `bindStorageJob(...)` mà không cấp phát lượt đặt chỗ mới.
