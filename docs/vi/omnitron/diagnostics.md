---
id: "vi/omnitron/diagnostics"
slug: "/vi/docs/omnitron/diagnostics"
title: "Chẩn đoán vận hành"
description: "Diễn giải kết quả chẩn đoán, truy vết bằng chứng và xác minh quá trình khôi phục trong CLI hoặc Console."
locale: "vi"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "2a04a832d9f9ddf6"
---

# Chẩn đoán vận hành {#operational-diagnostics}

Một kết quả chẩn đoán phải cho biết điều gì đã lỗi, những gì đã được quan sát thấy và biện pháp nào có thể khôi phục dịch vụ. Omnitron sử dụng cùng một giao ước phát hiện lỗi (finding contract) cho các câu lệnh, trạng thái sức khỏe runtime và các bộ điều hợp thông báo. Việc ghi nhận được sự cố không đồng nghĩa với đã khôi phục, và việc broker tiếp nhận thông báo không đồng nghĩa với việc người nhận đã nhận được tin nhắn.

`doctor` kiểm tra toàn bộ schema cơ sở dữ liệu nội bộ, bao gồm cả bảng `metrics_samples` của Titan. Bước kiểm tra kiểu dữ liệu thông thường trong bộ test xác minh rằng danh sách bảng bắt buộc bao phủ cả các bảng module kế thừa lẫn các bảng riêng của Omnitron. Việc thiếu bảng metrics là một phát hiện lỗi cơ sở dữ liệu, chứ không phải một biểu đồ trống ở trạng thái khỏe mạnh.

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

`doctor --volumes-only` kiểm tra các volume đã mount trên host theo yêu cầu (nhóm theo socket fingerprint, thiết bị và ID hệ thống tệp, đồng thời gắn cờ `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` và `infra.health-probe`), trong khi `--compare-volumes <file>` so sánh sự khác biệt với một bản chụp volume đã lưu (`infra.volume-comparison`).

Mục chẩn đoán node trên Console hiển thị cùng các chỉ báo sức khỏe như CLI. Chỉ báo `runtime-diagnostics` lưu giữ các lỗi runtime chưa được giải quyết. Mở rộng mục **Evidence and recovery** để xem nguyên nhân, số lần xuất hiện và các bước tiếp theo; liên kết log sẽ giữ nguyên node đang chọn. Khi chuyển đổi node, các chỉ số của node trước đó sẽ bị xóa ngay lập tức. Hộp thoại hiển thị trạng thái đang tải cho đến khi node được chọn phản hồi, và một yêu cầu cũ hơn không thể ghi đè lên kết quả kiểm tra mới hơn.

| Ranh giới lỗi | Bằng chứng và phản hồi |
| --- | --- |
| Tiến trình ứng dụng | Titan phân loại lỗi vận hành và kiểm soát quá trình tắt (shutdown); Omnitron giám sát trạng thái tiến trình và thu thập log |
| Tiến trình daemon | Các promise rejection chưa được xử lý, ngoại lệ chưa được bắt và lỗi khởi động sẽ tạo ra chẩn đoán có cấu trúc và đã được ẩn thông tin nhạy cảm |
| Tác vụ theo lịch | Dọn dẹp phiên, thu thập metrics, đánh giá cảnh báo, fleet heartbeat, xoay vòng log và sao chép dữ liệu giữ nguyên trạng thái lỗi cho đến khi có một lần chạy thành công |
| Thành phần phụ thuộc khi khởi động | Migration thất bại, thiếu đăng ký scheduler, telemetry, trace và bầu chọn leader vẫn hiển thị rõ trong trạng thái sức khỏe |
| Cơ sở dữ liệu | Lỗi từ chối truy vấn, nguyên nhân lồng nhau, mã lỗi driver, lỗi transaction/rollback và tính toàn vẹn của migration vẫn có thể phân biệt được |
| Event observer | Các lỗi bất đồng bộ thông thường và wildcard được trả về phía gọi; lỗi ở notification lifecycle observer làm suy giảm trạng thái sức khỏe mà không gửi lại các tin nhắn đã giao |
| Gửi cảnh báo | Alert outbox hiện tại giữ lại các chuyển đổi trạng thái đang chờ xử lý và ghi nhận lỗi gửi, bao gồm cả trường hợp thiếu consumer |
| Kênh truyền thông báo | Bộ điều hợp chẩn đoán phân biệt giữa trạng thái đã vào hàng đợi, trùng lặp, consumer không khả dụng và phát hành thất bại |

Trạng thái sức khỏe runtime là một hình chiếu có giới hạn của tiến trình daemon này, chứ không phải một kho lưu trữ sự kiện bền vững thứ hai. Nó lưu giữ tối đa 100 mã chẩn đoán đang hoạt động và đếm số lần lặp lại. Log của daemon mới là bản ghi bền vững. Các bản ghi bị đẩy ra khỏi bộ nhớ đệm được báo cáo là mất phạm vi bao phủ hình chiếu (lost projection coverage); việc khởi động lại sẽ xóa trạng thái cục bộ của tiến trình, chứ không xóa log. Các lỗi chưa được xử lý không tự động được tuyên bố là đã khôi phục. Các tác vụ định kỳ chỉ xóa phát hiện lỗi của riêng chúng sau lần thực thi thành công tiếp theo.

Ranh giới stderr khẩn cấp sử dụng thao tác ghi đồng bộ gốc (native synchronous writes). Đĩa đầy, pipe bị đóng hoặc descriptor không thể ghi sẽ không thể phát ra lỗi stream chưa được xử lý và làm chấm dứt owner trong khi nó đang báo cáo một sự cố khác. Các lần ghi thất bại vẫn giữ lại số đếm, lỗi gần nhất và dấu thời gian trong trạng thái sức khỏe `runtime-diagnostics`, ngay cả sau khi phát hiện lỗi ban đầu đã được giải quyết. Những bản ghi này nằm trong vùng nhớ có giới hạn; bộ nhớ lưu trữ không khả dụng đồng nghĩa với việc chúng không được ghi nhận bền vững. Lần xuất dữ liệu thành công tiếp theo sẽ xóa lỗi xuất hiện tại, trong khi số lần thất bại vẫn được giữ nguyên. Trạng thái sức khỏe của Titan logger sink và durable log journal tự báo cáo các lỗi bất đồng bộ và xác nhận commit của riêng chúng; việc tiếp nhận một lệnh gọi log không chứng minh được rằng dữ liệu đã được lưu bền vững.

Trình giám sát tiến trình theo dõi các ngoại lệ mà không thay thế chính sách tắt (shutdown) của Titan. Một ngoại lệ nghiêm trọng (fatal exception) không trở nên an toàn chỉ bằng cách ghi log lại. Trạng thái khỏe mạnh cũng không chứng minh tính đúng đắn của ứng dụng: hãy đăng ký các kiểm tra sức khỏe theo nghiệp vụ (domain health checks) và giám sát độ bao phủ của chúng. Các daemon cũ hơn chưa có chỉ báo runtime sẽ xuất hiện dưới dạng phạm vi chưa được kiểm tra trong `doctor`.

## Một host đang chạy có ổ đĩa bị lỗi {#host-storage-health}

*Có sẵn từ Omnitron 0.4.15.*

Một máy chủ vẫn có thể tiếp tục trả lời các yêu cầu sau khi mất một bên của mảng mirror hai ổ đĩa. Ổ đĩa còn lại tiếp tục phục vụ các thao tác đọc và ghi, nhưng thêm một lỗi nữa có thể làm toàn bộ mảng đĩa ngoại tuyến. Biểu đồ dung lượng trống hay kết quả kiểm tra sức khỏe ứng dụng thành công không thể cho bạn biết còn lại bao nhiêu bản sao của dữ liệu.

Mỗi daemon Linux đọc danh mục lưu trữ từ kernel của chính nó theo chu kỳ giám sát. Quy tắc tích hợp sẵn **Linux storage degraded** sẽ mở một cảnh báo mức nghiêm trọng ngay ở lỗi được xác nhận đầu tiên. Đối với mảng mirror RAID1, ba quan sát sau đây có thể xuất hiện trong cùng một sự cố.

| Quan sát từ kernel | Diễn giải cho người vận hành |
| --- | --- |
| `md0` báo cáo `degraded=1` và chỉ một trong hai thành viên đang đồng bộ | Mảng mirror đã mất khả năng dự phòng. |
| `nvme1` báo cáo `state=dead` | Linux không thể sử dụng bộ điều khiển (controller) đó được nữa. |
| `nvme1n1` báo cáo `sectors=0` | Namespace hiện không cung cấp dung lượng khả dụng nào. |

Mở **Alerts** để xác định node đang báo cáo. Với quyền đọc hệ thống, **Inspect storage** sẽ đưa bạn thẳng đến tab **Storage** của host đó. Sử dụng `omnitron --json system --node <node-id>` để lấy dữ liệu tương tự qua mạng mesh đã xác thực. Một lỗi từ kernel sẽ xác định các thiết bị bị ảnh hưởng. Kỹ thuật viên phần cứng có thể dùng các quan sát đó để phân biệt ổ đĩa hỏng với sự cố ở khe cắm, bộ điều khiển hoặc nguồn điện.

Các mẫu thu thập lặp lại sẽ cập nhật vào cùng một sự cố. Một node bị mất kết nối, một thiết bị không thể đọc được hoặc một mảng mirror vẫn đang rebuild đều không thể xác nhận đã khôi phục. Ngay khi daemon quan sát thấy các thiết bị bị ảnh hưởng hoặc các mảng mirror liên quan đã phục hồi, nó sẽ ghi nhận một chuyển đổi sang trạng thái đã giải quyết. Daemon khởi phát sẽ gửi các chuyển đổi mức nghiêm trọng thông qua alert sink đã cấu hình. Controller sẽ hiển thị sự cố khi node đồng bộ hóa. Hãy cập nhật controller trước, sau đó mới đến các node được giám sát. Các daemon cũ hơn có thể báo cáo dung lượng trống mà không báo cáo trạng thái sức khỏe phần cứng.

## Tiến trình, sức khỏe và điều kiện tiên quyết khi khởi chạy {#process-health-and-start-prerequisites}

`stack list`, `stack status` và Console hiển thị vòng đời tiến trình tách biệt khỏi trạng thái sức khỏe ứng dụng. **Running** có nghĩa là các tiến trình kỳ vọng được quan sát thấy đang trực tuyến; điều đó không chứng minh các kiểm tra nghiệp vụ của chúng đã đạt. **Healthy**, **Health warning**, **Unhealthy** và **Health unknown** mô tả các kết quả kiểm tra đó. Một ứng dụng được chủ động dừng lại sẽ có trạng thái sức khỏe là **Not running**, thay vì một lỗi thăm dò (probe) giả tạo.

Chi tiết stack giữ nguyên thông tin ứng dụng, node vật lý và các kiểm tra bị lỗi hoặc có cảnh báo. Một replica khỏe mạnh không thể che giấu một replica chưa được quan sát trên node khác. Các phép đo bị thiếu và các lần đọc owner/node thất bại vẫn giữ trạng thái chưa rõ (unknown). Các trình đọc stack cục bộ đồng thời dùng chung một quan sát owner, và một tiến trình bị thay thế trong lúc đọc không thể kế thừa trạng thái sức khỏe của tiến trình trước đó. CLI và Console sử dụng cùng một kết quả đọc thông qua `stackHealthReading` và `healthLabel` từ `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites** (`stack diagnose`) là một bước kiểm tra tiền khởi chạy (preflight) riêng biệt, chỉ đọc: nó giải thích việc khởi chạy sẽ yêu cầu hoặc thay đổi những gì. Nó không khởi động ứng dụng và không thể xác lập trạng thái sức khỏe cho một lần khởi chạy trong tương lai.

## Quyền sở hữu hạ tầng của stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` và tính năng chẩn đoán stack của Console kiểm tra thẩm quyền cấp phát (provisioning authority) trước khi kiểm tra các dịch vụ được suy luận. Đối với quyền sở hữu hạ tầng `controller` và `external`, **Infrastructure ownership** giải thích bên nào nắm quyền cấp phát/migration và **Application connections** vẫn giữ trạng thái **unknown** cho đến khi khả năng truy cập endpoint, thông tin xác thực và schema thực sự được kiểm tra. Node không tự tạo cơ sở dữ liệu hay container thay thế để làm cho chỉ số đó chuyển sang màu xanh. Các khai báo hạ tầng xung đột hoặc thiếu ràng buộc nguồn controller (controller source binding) sẽ chặn quá trình chẩn đoán với lý do cấu hình. Xem thêm [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership).

## Kết nối RPC và sao chép dữ liệu {#rpc-connection-and-replication}

Chạy `omnitron node check <id>` hoặc mở **Nodes → Diagnostics**. Cả hai đều sử dụng cùng một kết quả đo kết nối. Một ứng dụng đang chạy, một máy có thể truy cập qua SSH và một phiên RPC đã xác thực đang hoạt động là những quan sát tách biệt nhau.

Các chế độ xem stack và release báo cáo **Inventory observed** hoặc **Inventory unavailable**. Trạng thái thứ hai có nghĩa là controller không thể đọc quyền sở hữu ứng dụng; điều này không chứng minh rằng host hay lớp truyền tải đang ngoại tuyến. Cấu trúc liên kết (topology) vẫn giữ node đó là **unknown**, và `stack status` báo cáo danh mục của nó là **unobserved**. Hãy dùng công cụ chẩn đoán node để phân biệt lỗi kết nối với trường hợp tiến trình sở hữu không khả dụng; quá trình sao chép dữ liệu vẫn có thể tiếp tục hoạt động ngay cả khi danh mục ứng dụng không khả dụng.

| Quan sát | Ý nghĩa và bước tiếp theo |
| --- | --- |
| Kết nối trực tiếp / qua SSH | Có RPC heartbeat gần đây và thông tin xác thực dịch vụ đã được kiểm chứng; hãy kiểm tra quá trình sao chép dữ liệu riêng |
| Đang mở / đang xác thực | Quá trình thiết lập kết nối đang diễn ra |
| Mất kết nối / đang thử lại | Đọc lỗi truyền tải, lỗi dọn dẹp, thời điểm thử lại tiếp theo và số lần thử |
| Heartbeat đã cũ | Hiện không rõ khả năng kết nối; một lần ping thành công trước đây không phản ánh tình trạng hiện tại |
| Đang bắt kịp (Catching up) | Việc truyền dữ liệu đang hoạt động, nhưng mục đang chờ lâu nhất đã cũ ít nhất 60 giây |
| Đang gửi, không rõ tuổi hàng đợi | Một node phiên bản cũ báo cáo các xác nhận nhưng không thể chứng minh tuổi hàng đợi; hãy nâng cấp node để xác minh độ trễ |
| Sao chép bị trễ | Có các mục đang chờ và không có xác nhận nào đến trong suốt 60 giây |
| Sao chép gặp lỗi | Kiểm tra lỗi đọc, tiếp nhận (ingestion) hoặc xác nhận được báo cáo; các mục trong hàng đợi vẫn đang ở trạng thái chờ |
| Không rõ trạng thái sao chép | Không có kết nối đã xác thực gần đây hoặc không có kết quả đo sao chép mới nào khả dụng |

Master thường pull mỗi 15 giây. **In sync** (đã đồng bộ) có nghĩa là hàng đợi trống. **Keeping up** (đang theo kịp) đòi hỏi cả hai điều kiện: có xác nhận (acknowledgement) gần đây và mục đang chờ lâu nhất dưới 60 giây. Chỉ riêng một xác nhận mới không thể chứng minh điều này: một lượng tồn đọng lớn từ trước vẫn có thể đang trong quá trình bắt kịp. Các node phiên bản cũ hơn không có bằng chứng về tuổi hàng đợi sẽ hiển thị **delivery active, queue age unavailable** (đang gửi, không rõ tuổi hàng đợi) thay vì trạng thái đồng bộ màu xanh. Chi tiết chẩn đoán bao gồm `oldestPendingAgeMs`, `lastSyncAgeMs` cục bộ trên node (để tránh lệch đồng hồ), và `deliveryRatePerSecond` trên cửa sổ trượt 60 giây, bao gồm cả thời gian nhàn rỗi. Chỉ những hàng mới được xác nhận mới được tính; các xác nhận trùng lặp không làm mới tiến độ. Lỗi đọc cơ sở dữ liệu được lan truyền dưới dạng **unavailable** (không khả dụng), tuyệt đối không hiển thị thành hàng đợi trống. Trường `connected` cũ của slave đại diện cho kênh push tùy chọn của nó và không phải là bằng chứng về quá trình sao chép do master điều khiển. Một yêu cầu trạng thái thất bại sẽ được hiển thị là **unavailable** kèm theo lý do.

Telemetry relay tùy chọn có quan sát tường minh riêng, được CLI và Console diễn giải giống hệt nhau thông qua `relayReading(data)` từ `@omnitron-dev/omnitron/relay-reading`. Một controller sử dụng bộ tổng hợp cơ sở dữ liệu cục bộ sẽ báo cáo **local database** mà không cần lớp truyền tải từ xa. Một relay đã dừng, thiếu đích đến, lỗi truyền tải hoặc các mục bị rớt vẫn hiển thị rõ ràng. Các worker báo cáo **not applicable** vì log và metric của chúng sử dụng outbox sao chép bền vững; hãy kiểm tra bằng chứng xác nhận của nó ở phần trên. Đây là phản hồi tường minh từ node, không bao giờ là suy đoán từ lỗi thiếu dịch vụ. Các node cũ hơn chưa có hợp đồng này, xác thực thất bại và lỗi đọc vẫn giữ trạng thái **unavailable** kèm lý do, không tự tạo bộ đếm mất mát bằng 0.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Các sự kiện ngắt kết nối Netron và lỗi heartbeat sẽ kích hoạt kết nối lại với thời gian chờ tăng dần (backoff) từ 5 giây đến 2 phút. Quá trình dọn dẹp peer và SSH tunnel chạy độc lập với thời hạn gộp tối đa là 5 giây, do đó một thao tác đóng bị kẹt không thể vô hiệu hóa việc thử lại. Kết nối thay thế sẽ thực hiện xác thực lại. `authenticated` chỉ trở thành true sau khi peer đó chấp nhận thông tin xác thực dịch vụ, và được đặt lại khi ngắt kết nối. Phản hồi từ peer cũ không thể ghi đè trạng thái của nó hay xác nhận công việc mới. Các thao tác RPC không được phát lại ngầm định; chỉ những thao tác lũy đẳng (idempotent) được đánh dấu có thể thử lại một cách tường minh mới tham gia cơ chế thử lại.

`OmnitronNodes.getMeshStatus()` bao gồm `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` và `lastPullAt`. Các mốc thời gian này mô tả các quan sát tại thời điểm kiểm tra, không phải sự đảm bảo giữa các lần thăm dò. Console làm mới hộp thoại chẩn đoán đang mở mỗi 5 giây và tạm dừng gửi yêu cầu khi hộp thoại bị ẩn hoặc đang bận.

## Dịch vụ classic và công việc đã hoàn thành {#classic-services-and-completed-work}

Các ứng dụng được khởi chạy thông qua `script` khai báo `readiness` trong mục ecosystem của chúng. Nếu không có khai báo này, chúng sẽ giữ trạng thái `degraded` với mã `readiness_not_configured`: chỉ riêng `online` không khẳng định được tính sẵn sàng. Các ứng dụng bootstrap nguyên bản (native) sử dụng `hooks.onHealthCheck`; các đầu dò (probe) HTTP tùy chọn có thể bổ sung cho đánh giá đó.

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

Một HTTP probe yêu cầu mã trạng thái kỳ vọng (mặc định là 200), từ chối chuyển hướng (redirect) và tùy chọn đối khớp chính xác các trường JSON cấp cao nhất. Cơ chế này kiểm tra một hợp đồng đã khai báo, chứ không phải toàn bộ các nghiệp vụ. Hãy dùng `/` không kèm `expect` cho frontend; dùng các trường nghiệp vụ cho service. Phản hồi bị giới hạn ở mức 64 KiB; thông tin chẩn đoán không bao giờ chứa nội dung phản hồi hay chuỗi truy vấn của URL. Thông tin xác thực nhúng trong URL sẽ bị từ chối.

Đối với một background worker kiểu classic, hãy khai báo một probe `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Báo cáo **sau khi hoàn thành công việc thực tế**, không báo cáo theo bộ đếm thời gian độc lập với công việc đó:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Khi có lỗi, cần phát hành trạng thái `unhealthy` kèm tên các mục kiểm tra thất bại và gợi ý khôi phục. Một báo cáo `degraded` ban đầu có thể giải thích rằng chu kỳ đầu tiên vẫn đang chờ xử lý. Hãy đợi (await) mỗi lần ghi; hàm trợ giúp sẽ thay thế nguyên tử một tệp có quyền mode-0600. Bên ngoài supervisor, khi không có đường dẫn báo cáo nào được cấu hình, thao tác này sẽ không làm gì (no-op). Không có heartbeat khỏe mạnh tự động. Hãy đặt giới hạn độ mới đủ để bao phủ thời gian xử lý thực tế cộng với khoảng thời gian nhàn rỗi bình thường; báo cáo bị thiếu, quá hạn, sai định dạng hoặc mang thời gian ở tương lai đều khiến kiểm tra sẵn sàng thất bại.

Omnitron truyền `OMNITRON_HEALTH_FILE` (được phân giải tương đối theo `cwd` của ứng dụng) và một `OMNITRON_RUN_ID` mới cho mỗi lần khởi chạy classic. Các script bọc (wrapper) phải kế thừa các biến này. Báo cáo từ một lần khởi chạy trước đó sẽ bị từ chối. Các ngôn ngữ khác có thể phát hành nguyên tử cùng một hợp đồng JSON UTF-8 như sau:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` là thời gian Unix tính bằng mili-giây tại thời điểm hoàn tất; hãy dùng thời gian thực tế, không dùng giá trị trong ví dụ này. Báo cáo chấp nhận từ 1–32 mục kiểm tra có tên và kích thước tối đa 64 KiB. Symlink và các tệp đặc biệt bị từ chối. Lỗi tổng thể không thể bị che giấu bởi các mục kiểm tra đạt. Các worker dùng bootstrap sử dụng health hook của Titan thay cho tệp heartbeat.

Các phép đo được thực hiện theo nhu cầu từ các trình đọc trạng thái sức khỏe. Các lần đọc đồng thời sẽ dùng chung một probe; kết quả được lưu đệm trong `intervalMs` (mặc định 5 giây). Cấu hình thay đổi hoặc lần khởi chạy mới sẽ làm mất hiệu lực bộ đệm đó. Các chuyển đổi trạng thái tạo ra sự kiện log daemon `application.readiness.changed`. Lệnh CLI `health`, các probe `health-check` đã khai báo và Console đều sử dụng chung các phép đo này. Sau khi thêm khai báo heartbeat, hãy khởi động lại worker tương ứng để nhận các biến kênh báo cáo.

### Bản phát hành bất biến {#immutable-releases}

Người vận hành có thể bổ sung kiểm tra sẵn sàng HTTP mà không cần chỉnh sửa một bản phát hành đã cài đặt. Trong tệp `~/.omnitron/config.json` của node, `applicationReadiness` ánh xạ chính xác tên ứng dụng đầy đủ tới cùng hợp đồng probe đó. Ví dụ:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Hãy hợp nhất trường này vào cấu hình daemon hiện có; không thay thế các thiết lập khác. Việc khởi động lại daemon có kiểm soát sẽ kích hoạt nó. Ký tự đại diện (wildcard) và việc chèn heartbeat đều bị từ chối. Đây là phương án dự phòng khi ứng dụng chưa có khai báo readiness; khai báo thuộc về bản thân ứng dụng luôn được ưu tiên hơn. Kiểm tra sức khỏe miền nghiệp vụ nguyên bản luôn được giữ nguyên. Một bản phát hành ứng dụng mới nên tự khai báo hợp đồng riêng của mình, cho phép gỡ bỏ cấu hình dự phòng này của người vận hành trong quá trình triển khai bình thường.

## Trạng thái container và ý định stack {#container-state-and-stack-intent}

Chỉ báo Docker đọc dữ liệu từ Docker và sổ đăng ký stack cục bộ. Các container của một local stack đang được bật hoặc đang chạy là bắt buộc: container bị thiếu hoặc đã dừng sẽ khiến kiểm tra sức khỏe thất bại. Các healthcheck ở trạng thái unhealthy/starting vẫn được hiển thị. Một container đã dừng sạch sẽ của một local stack được biết là đã tắt sẽ được báo cáo là ngừng hoạt động có chủ đích; healthcheck lỗi cũ của nó không bị coi là lỗi hiện tại. Cơ chế này không bao giờ tự khởi động, xóa hay tạo lại container. Một container đã dừng bị loại khỏi **danh mục reconciler hiện tại** của stack đang hoạt động sẽ được báo cáo là đã nghỉ hưu (retired). Chỉ riêng tên stack trùng khớp không thể chứng minh trạng thái nghỉ hưu. Một container đã nghỉ hưu nhưng vẫn đang chạy sẽ giữ mức cảnh báo, và việc thiếu các container bắt buộc vẫn tính là thất bại.

Quyền sở hữu không xác định là một cảnh báo, không phải bằng chứng cho thấy một container là không cần thiết. Cấu hình chưa được nạp, stack chưa đăng ký và lỗi đọc trạng thái mong muốn vẫn được hiển thị tường minh. Hãy kiểm tra cấu hình dự án, quá trình khởi động stack và log container trước khi thay đổi ý định vận hành. Việc Docker không khả dụng sẽ khiến chỉ báo thất bại ngay cả khi trạng thái reconciler lưu đệm trước đó khẳng định đã sẵn sàng. Tất cả các lý do thất bại đồng thời đều được giữ lại.

## Tính sẵn sàng của miền nghiệp vụ {#domain-readiness}

Trạng thái tiến trình và tính sẵn sàng trả lời hai câu hỏi khác nhau. `online` nghĩa là tiến trình được giám sát đang chạy. Một worker có event loop hoạt động bình thường vẫn có thể không ghi (commit) được dữ liệu hoặc không hoàn thành được nghiệp vụ của mình.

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

Nêu rõ tên phần phụ thuộc hoặc luồng (stream) gặp lỗi. Bao gồm mã lỗi ổn định, điều kiện quan sát được, tác động lên dịch vụ và bước kiểm tra hữu ích tiếp theo. Trả về các thông tin này trong `checks[].message`; một đối tượng `details` riêng tư sẽ không được chuyển tiếp thành các mục kiểm tra chẩn đoán. Daemon sẽ thêm tiền tố tên ứng dụng/tiến trình và đưa chính các thông báo này tới `omnitron health <app>` cũng như chế độ xem sức khỏe ứng dụng trên Console.

- Kiểm tra công việc đã hoàn thành thành công và độ mới của dữ liệu, không chỉ kiểm tra kết nối. Redis có thể phản hồi `PING` trong khi vẫn từ chối lệnh ghi vì lỗi OOM; một collector có thể nhận các sự kiện nhưng không ghi nhận được sự kiện nào.
- Tính đến mọi luồng dữ liệu bắt buộc. Kết quả bị thiếu, chu kỳ quá hạn và câu trả lời không đọc được tuyệt đối không được biến thành trạng thái khỏe mạnh thông qua một danh sách rỗng hay một trạng thái mặc định.
- Bảo toàn đánh giá thất bại của worker khi chuyển đổi từ một cấu trúc sức khỏe cũ hơn. Không nâng hạng trạng thái thành đạt chỉ vì bộ chuyển đổi không xác định được nguyên nhân.
- Ghi log các chuyển đổi sang trạng thái lỗi và khôi phục bằng trình ghi log có cấu trúc của Titan. Bao gồm định danh tài nguyên và bằng chứng, lược bỏ các lần thăm dò khỏe mạnh không thay đổi, đồng thời tránh ghi thông tin bí mật và payload yêu cầu thô.
- Chỉ khôi phục trạng thái khỏe mạnh sau khi công việc bắt buộc đã thành công. Việc kết nối lại một nguồn dữ liệu có thể khiến một cửa sổ dữ liệu bị thiếu hụt trong vài phút; hãy giữ nguyên giải thích đó cho đến khi cửa sổ dữ liệu có thể sử dụng được. Không xóa bỏ bằng chứng lỗi hoặc tự bịa ra dữ liệu bị thiếu.

Để tổng hợp các kiểm tra miền nghiệp vụ đã hoàn thành thành một `AppHealthAnswer` duy nhất mà không phải chạy lại các probe (đồng thời vẫn giữ lại các lỗi không nghiêm trọng được phép bỏ qua), hãy sử dụng `aggregateAppHealth(checks, { running, nonCritical })` được export từ `@omnitron-dev/omnitron/health`.

Để xác minh các bảng, cột và khóa ngoại PostgreSQL bắt buộc trong quá trình khởi động mà không kéo theo runtime của daemon Omnitron, hãy import trình kiểm tra schema độc lập từ `@omnitron-dev/omnitron/readiness` (được re-export từ `@omnitron-dev/titan-database/readiness`):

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

Đối với các thử nghiệm đã đăng ký, hãy đặt các bộ chuyển đổi chẩn đoán bên ngoài các artifact bất biến của worker. Xác minh các artifact đã ghim trước và sau khi kích hoạt, và chỉ khởi động lại worker bị ảnh hưởng. Quá trình khôi phục vận hành tuyệt đối không được âm thầm tạo ra một bản cài đặt mới dưới một danh tính thử nghiệm đang tồn tại.

## Giám sát bảo trì bằng cùng một hợp đồng kiểm tra sức khỏe {#supervise-maintenance-with-the-same-health-contract}

Khai báo tác vụ bảo trì hạ tầng như một ứng dụng trong hệ sinh thái khi tác vụ đó cần vòng đời độc lập. Sử dụng Titan Scheduler cho khoảng thời gian chạy, cơ chế chống chồng chéo và tắt có trật tự. Trả về các mục kiểm tra có tên thông qua `onHealthCheck`, để CLI và Console báo cáo cùng một chính sách, lần thử hoàn tất gần nhất, dung lượng của thành phần phụ thuộc và hành động khôi phục. Chỉ riêng một nhịp kích hoạt của bộ lập lịch không phải là bằng chứng cho thấy thao tác đã thành công.

Đối với một pipeline stream bền vững, chính sách dọn dẹp an toàn cần cả giới hạn theo thời gian lưu giữ lẫn xác nhận từ mọi consumer group. Kiểm tra vị trí của các group và các mục đang chờ xử lý một cách nguyên tử cùng với thao tác xóa; ranh giới được tính từ một lần quan sát trước đó có thể đã lỗi thời. Từ chối dọn dẹp khi thiếu consumer journal bắt buộc. Giới hạn khối lượng công việc mỗi chu kỳ và thử lại bằng cách tính lại ranh giới sau khi bị mất phản hồi. Mặc định đặt thành phần bảo trì tái sử dụng ở chế độ chỉ quan sát; đặt thao tác xóa chủ động thành một chính sách triển khai tường minh.

Khả năng khôi phục dung lượng phải luôn thực hiện được ngay cả khi các thao tác ghi thông thường bị từ chối. Ví dụ, việc cắt gọn stream nội tuyến đi kèm với `XADD` không thể giải phóng bộ nhớ khi Redis từ chối toàn bộ thao tác ghi với lỗi OOM. Hãy kiểm thử cơ chế dọn dẹp độc lập dưới chính lỗi thực tế đó, cũng như với các mục đang chờ xử lý, lượng tồn đọng chưa đọc, nhiều consumer và tình huống tạo consumer mới giữa thời điểm quan sát và thực thi. Một chỉ báo dung lượng phải đọc hạn mức ghi và giữ nguyên trạng thái lỗi cho đến khi công việc hữu ích hoạt động trở lại.

Ghi nhật ký các chuyển đổi trạng thái và bản tóm tắt công việc có giới hạn, chứ không ghi mọi lần thăm dò thành công. Hiển thị chế độ chỉ quan sát và trạng thái dọn dẹp bị chặn dưới dạng mức độ sẵn sàng suy giảm, kèm theo lý do dữ liệu được giữ lại. Tách riêng phần bảo trì khỏi các artifact ứng dụng bất biến khi việc thay đổi chính sách vận hành không được phép làm thay đổi phần triển khai đã đăng ký của một thử nghiệm. Cũng cần lập tài liệu về các giới hạn lưu giữ của chính producer; một cơ chế bảo vệ bảo trì không thể cam kết mức đảm bảo mạnh hơn toàn bộ pipeline.

## Một hợp đồng độc lập với tầng truyền tải {#one-transport-independent-contract}

Import từ `@omnitron-dev/omnitron/diagnostics`, hoặc từ `@omnitron-dev/titan/diagnostics` trong ứng dụng Titan độc lập.

- `DiagnosticFinding`: `id` ổn định, mức độ nghiêm trọng, tiêu đề, bằng chứng và hướng khắc phục tùy chọn.
- `DiagnosticEvent`: một finding kèm theo `eventId`, dấu thời gian, nguồn, trạng thái đã phát sinh/đã xử lý, và các định danh tương quan/tài nguyên tùy chọn.
- `DiagnosticSink.deliver(event)`: trả về biên nhận đã đưa vào hàng đợi/trùng lặp hoặc từ chối.
- `describeError`: định dạng nguyên nhân lồng nhau có giới hạn độ dài và an toàn trước vòng lặp tham chiếu, bao gồm `AggregateError` và mã lỗi driver cơ sở dữ liệu. `describeError(error, 0, sensitiveValues)` cũng ẩn các giá trị thông tin xác thực được cung cấp trước khi cắt ngắn thông điệp hoặc nguyên nhân lồng nhau; hãy sử dụng hàm này khi lỗi từ tiến trình con có thể chứa thông tin xác thực dưới dạng tham số vị trí.
- `sanitizeDiagnostic`: xác thực hợp đồng, lọc danh sách trường cho phép, ẩn các dạng thông tin xác thực phổ biến và giới hạn độ dài văn bản/bằng chứng trước khi phân phối.

Chỉ gửi các dữ kiện vận hành. Cơ chế ẩn thông tin xác thực chỉ là lớp phòng vệ, không phải sự cho phép để đưa vào nội dung yêu cầu, dữ liệu cá nhân, giá trị SQL trực tiếp hay siêu dữ liệu tùy ý. Stack thô, header và đối tượng payload sẽ không được adapter chuyển tiếp.

## Adapter thông báo Titan tùy chọn {#optional-titan-notification-adapter}

Các tích hợp dành riêng cho từng ứng dụng nhắn tin được tách biệt một cách có chủ đích. Cầu nối dùng chung sử dụng tầng truyền tải `titan-notifications` đã cấu hình, cùng hàng đợi, chính sách thử lại và DLQ của nó. Nó không tạo thêm công cụ phân phối cạnh tranh nào và không gửi gì cho đến khi được kết nối và gọi một cách tường minh.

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

Đăng ký một consumer trước khi phát hành thông điệp. Thông điệp sử dụng kiểu `operational.diagnostic` và siêu dữ liệu `schemaVersion: 1`. Kênh mặc định là `diagnostics.operational`; các sự kiện mức nghiêm trọng/lỗi yêu cầu độ ưu tiên khẩn cấp/cao. Cơ chế khử trùng lặp sử dụng định danh sự kiện và chuyển đổi trạng thái với cửa sổ truyền tải 24 giờ. Hãy tái sử dụng cùng một định danh qua các lần thử lại. Việc phân phối ngoài cửa sổ đó có thể bị trùng lặp và bên nhận phải đảm bảo tính lũy đẳng. Biên nhận đã đưa vào hàng đợi chỉ xác nhận phía broker. Xác nhận từ consumer, các lần thử lại và xử lý DLQ sẽ quyết định việc phân phối tiếp theo; không có cam kết phân phối chính xác một lần từ đầu đến cuối.

`DiagnosticDeliveryError` có nghĩa là không có consumer hoặc lượt phát hành chưa được xác nhận. Một stream gặp lỗi sẽ từ chối toàn bộ lượt phân phối song song (fan-out), ngay cả khi các stream khác đã chấp nhận. Hãy thử lại với cùng định danh sự kiện: các stream đã xác nhận sẽ khử trùng lặp lần thử lại đó, trong khi các stream gặp lỗi có thể tiếp nhận nó. Lỗi Redis và các xác nhận không hợp lệ không bao giờ được tính là bản trùng lặp. Nguyên nhân từ tầng truyền tải được giữ lại kèm cơ chế ẩn thông tin xác thực, kể cả khi một trình quan sát lỗi thất bại song song với quá trình phát hành. Điều này cho phép một producer bền vững hiện có giữ lại bản ghi đang chờ cho đến khi tất cả stream khớp đều xác nhận sự kiện.

Các khóa khử trùng lặp tường minh giữ nguyên dấu câu thông qua mã hóa phần trăm. Khi nâng cấp, các khóa trước đây bị thay đổi bằng cách thay thế dấu gạch dưới sẽ bắt đầu một cửa sổ khử trùng lặp mới trên broker. Tính lũy đẳng của consumer phải bao phủ cả các lần thử lại vượt qua ranh giới triển khai đó.

## Kết nối hộp thư đi cảnh báo Omnitron hiện có {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` chuyển đổi payload của `monitoring.alertSink` sang hợp đồng dùng chung. Hãy gọi hàm này từ phương thức được công khai và cấu hình làm đích nhận cảnh báo của bạn. Hàm giữ nguyên định danh ổn định qua các lần thử lại và tạo các định danh sự kiện tách biệt cho trạng thái kích hoạt và trạng thái đã xử lý.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Hộp thư đi cảnh báo hiện tại gửi các chuyển đổi cảnh báo mức nghiêm trọng tới các đích nhận đã cấu hình. Adapter này không tự động chuyển tiếp mọi dòng nhật ký hay phát hiện trong thời gian chạy. Dấu thời gian của nó ghi nhận thời điểm tiếp nhận tại adapter; định danh cảnh báo gốc vẫn khả dụng để đối chiếu tương quan. Định tuyến ứng dụng nhắn tin, thông tin xác thực, chính sách người nhận và cơ chế leo thang cảnh báo thuộc trách nhiệm của consumer cần bổ sung riêng.

## Danh sách kiểm tra chèn lỗi {#failure-injection-checklist}

Kiểm thử các tình huống từ chối truy cập, cơ sở dữ liệu không thể kết nối, lỗi rollback, thiếu consumer cảnh báo, trình xử lý sự kiện bị từ chối và khả năng khôi phục sau mỗi lỗi tạm thời. Kiểm tra nguyên nhân gốc, trạng thái sức khỏe và mã thoát, sau đó xác minh rằng các lần thử lại không lặp lại những tác động đã được commit. Tài liệu [Các bảo đảm di trú](migrations.md) mô tả các ranh giới giao dịch và checksum được tất cả các lớp framework sử dụng.


## Cạn kiệt lưu trữ và quyền sở hữu thực thi {#storage-exhaustion-and-execution-ownership}

Thao tác ghi trạng thái nền bị lỗi được ghi nhận ngay lập tức và được tiến trình chủ thường trú giữ lại. Lỗi này không trở thành một promise bị từ chối chưa được xử lý. Ảnh chụp nhanh của tiến trình chủ báo cáo số thao tác ghi đang chờ, số lần ghi thất bại và lỗi lưu trữ bền vững hiện tại; `execution.state-persistence` cung cấp cùng phát hiện đó trong trạng thái sức khỏe của CLI và Console. Một ảnh chụp nhanh **đầy đủ** hoặc thao tác xóa sạch thành công sau đó có thể khôi phục độ bền vững của trạng thái hiện tại. Trước thời điểm đó, lệnh đẩy trạng thái của tiến trình chủ sẽ từ chối và không thể xác nhận việc tắt sạch sẽ.

Chỉ báo sức khỏe `log-sinks` báo cáo lỗi ở đích ghi của backend và các khoảng thiếu hụt byte. `execution.log-sinks` báo cáo bằng chứng tương đương của tiến trình chủ thường trú. Các journal còn khỏe vẫn tiếp tục nhận bản ghi khi một đích khác bị đầy. Các thao tác ghi thành công sau đó không xóa đi số byte chưa được xác nhận hoặc bị rớt trước đó, và thông báo lỗi tùy chỉnh từ tầng truyền tải được loại khỏi phản hồi kiểm tra sức khỏe. Hãy kiểm tra dung lượng đích ghi và các journal được giữ lại trước khi đưa ra khẳng định về tính đầy đủ của dữ liệu lịch sử.

Chỉ riêng mã thoát bằng 0 của backend không chứng minh được đó là một lần tắt nền tảng có chủ đích. Khi tiến trình chủ không còn tồn tại, tiến trình giám sát yêu cầu một biên nhận `clean:true` khớp với PID của tiến trình chủ đã quan sát và lần khởi động hiện tại của máy chủ trước khi thoát với trạng thái đã dừng. Biên nhận bẩn, bị thiếu hoặc lỗi thời sẽ giữ guardian ở trạng thái bị chặn kèm theo lý do đối soát; nó không bao giờ khởi chạy một tiến trình chủ khác đè lên các tiến trình ứng dụng đang còn sống. Nếu chính tệp trạng thái của tiến trình giám sát không thể ghi được, trạng thái nội bộ của nó sẽ giữ lại lỗi lưu trữ bền vững đó trong bộ nhớ.

Trên các node chủ được quản lý có `storageRoots` ảo, `ControllerMetricsStorage` bảo vệ vùng dự trữ của máy chủ bằng cách trì hoãn việc ghi số liệu PostgreSQL khi xuống dưới ngưỡng dự trữ `1/16` (trong khi vẫn duy trì các đợt quét dọn theo chính sách lưu giữ) và điều tiết các chỉ số đo định kỳ lặp lại (`sampledOut` so với `droppedSamples`; xem [bảo vệ vùng dự trữ trên máy chủ ảo](./observability.md#virtual-host-reserve-protection)). Các bộ lập lịch xử lý lô tin cậy được hỗ trợ bởi [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) sẽ ném ra `StorageJournalFullError` (`reason: 'limit' | 'storage'`) khi đạt tới hạn mức journal hoặc giới hạn slot và đối soát các lượt gửi bị gián đoạn thông qua `reconcile(id)` mà không cấp phát thêm lượt đặt chỗ mới.
