---
id: "vi/omnitron/diagnostics"
slug: "/vi/docs/omnitron/diagnostics"
title: "Chẩn đoán vận hành"
description: "Diễn giải kết quả chẩn đoán, truy vết bằng chứng và xác minh quá trình khôi phục trong CLI hoặc Console."
locale: "vi"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "c04f0109ec46f076"
---

# Chẩn đoán vận hành {#operational-diagnostics}

Một kết quả chẩn đoán phải cho biết điều gì đã lỗi, những gì đã được quan sát và điều gì có thể khôi phục dịch vụ. Omnitron sử dụng cùng một quy ước kết quả (finding contract) trong các lệnh, tình trạng sức khỏe runtime và bộ điều hợp thông báo. Ghi nhận được lỗi không có nghĩa là đã khôi phục, và việc broker tiếp nhận thông điệp không có nghĩa là con người đã nhận được thông báo.

`doctor` kiểm tra toàn bộ schema cơ sở dữ liệu nội bộ, bao gồm cả bảng `metrics_samples` của Titan. Bước kiểm tra kiểu (typecheck) thông thường trong bộ kiểm thử xác minh rằng danh sách bảng bắt buộc bao phủ cả các bảng module kế thừa lẫn các bảng riêng của Omnitron. Việc thiếu bảng metrics là một phát hiện lỗi cơ sở dữ liệu, không phải một biểu đồ trống ở trạng thái khỏe mạnh.

## Điều tra sự cố {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

Phần chẩn đoán node của Console hiển thị cùng các chỉ báo sức khỏe như CLI. Chỉ báo `runtime-diagnostics` lưu giữ các lỗi runtime chưa được giải quyết. Mở rộng mục **Bằng chứng và khôi phục** để xem nguyên nhân, số lần xảy ra và các bước tiếp theo; liên kết nhật ký giữ nguyên node đang chọn. Việc chuyển đổi node sẽ xóa ngay lập tức các thông số đọc được của node trước đó. Hộp thoại hiển thị trạng thái đang tải cho đến khi node được chọn phản hồi, và một yêu cầu cũ hơn không thể ghi đè lên lần kiểm tra mới hơn.

| Ranh giới lỗi | Bằng chứng và phản ứng |
| --- | --- |
| Tiến trình ứng dụng | Titan phân loại lỗi vận hành và kiểm soát quá trình tắt; Omnitron giám sát trạng thái tiến trình và thu thập nhật ký |
| Tiến trình daemon | Các rejection chưa được xử lý, ngoại lệ chưa được bắt và lỗi khởi động tạo ra dữ liệu chẩn đoán có cấu trúc và đã được ẩn thông tin nhạy cảm |
| Tác vụ theo lịch | Dọn dẹp phiên, metrics, đánh giá cảnh báo, heartbeat toàn cụm, xoay vòng nhật ký và sao chép dữ liệu giữ nguyên trạng thái lỗi cho đến khi có một lượt chạy thành công |
| Phụ thuộc khi khởi động | Lỗi migration, thiếu đăng ký bộ lập lịch, telemetry, trace và bầu chọn leader vẫn hiển thị trong trạng thái sức khỏe |
| Cơ sở dữ liệu | Từ chối truy vấn, nguyên nhân lồng nhau, mã driver, lỗi giao dịch/rollback và tính toàn vẹn migration vẫn có thể phân biệt được |
| Bộ quan sát sự kiện | Lỗi bất đồng bộ thông thường và wildcard được truyền tới bên gọi; lỗi ở bộ quan sát vòng đời thông báo làm suy giảm sức khỏe mà không gửi lại các thông điệp đã giao |
| Chuyển phát cảnh báo | Outbox cảnh báo hiện có giữ lại các chuyển đổi đang chờ xử lý và ghi nhận lỗi chuyển phát, bao gồm trường hợp thiếu consumer |
| Kênh truyền thông báo | Bộ điều hợp chẩn đoán phân biệt được trạng thái đang chờ hàng đợi, trùng lặp, consumer không khả dụng và xuất bản thất bại |

Sức khỏe runtime là một hình chiếu có giới hạn (bounded projection) của tiến trình daemon này, không phải là một kho lưu trữ sự kiện bền vững thứ hai. Nó lưu tối đa 100 mã chẩn đoán đang hoạt động và đếm số lần lặp lại. Nhật ký daemon mới là bản ghi bền vững. Các bản ghi bị đẩy ra ngoài được báo cáo là mất phạm vi bao phủ hình chiếu; việc khởi động lại sẽ xóa trạng thái cục bộ của tiến trình, không xóa nhật ký. Các lỗi chưa được xử lý không tự động được tuyên bố là đã khôi phục. Các tác vụ định kỳ chỉ tự xóa phát hiện lỗi của chính chúng sau lần thực thi thành công tiếp theo.

Ranh giới stderr khẩn cấp sử dụng cơ chế ghi đồng bộ gốc. Đĩa đầy, pipe bị đóng hoặc descriptor không thể ghi không thể phát ra lỗi stream chưa được xử lý để làm chấm dứt owner khi nó đang báo cáo một lỗi khác. Các lần ghi thất bại vẫn giữ lại số lần đếm, lỗi gần nhất và dấu thời gian trong trạng thái sức khỏe `runtime-diagnostics`, ngay cả sau khi phát hiện lỗi ban đầu đã được giải quyết. Những bản ghi này nằm trong bộ nhớ có giới hạn; bộ nhớ lưu trữ không khả dụng đồng nghĩa với việc chúng không được ghi lại bền vững. Lần thử xuất dữ liệu thành công tiếp theo sẽ xóa lỗi xuất hiện tại, trong khi bộ đếm lỗi vẫn được giữ nguyên. Tình trạng sức khỏe của Titan logger sink và nhật ký log bền vững tự báo cáo các lỗi bất đồng bộ và xác nhận commit của riêng chúng; việc tiếp nhận một lời gọi ghi log không chứng minh rằng dữ liệu đã được lưu bền vững.

Bộ giám sát tiến trình quan sát các ngoại lệ mà không thay thế chính sách tắt của Titan. Một ngoại lệ nghiêm trọng không trở nên an toàn chỉ bằng cách ghi log lại. Trạng thái khỏe mạnh cũng không chứng minh tính đúng đắn của ứng dụng: hãy đăng ký các kiểm tra sức khỏe theo nghiệp vụ và giám sát phạm vi bao phủ của chúng. Các daemon cũ hơn không có chỉ báo runtime sẽ xuất hiện dưới dạng phạm vi chưa được kiểm tra trong `doctor`.

## Máy chủ đang chạy nhưng có ổ đĩa bị lỗi {#host-storage-health}

*Có từ Omnitron 0.4.15.*

Một máy chủ vẫn có thể tiếp tục trả lời các yêu cầu sau khi mất một bên của mảng mirror hai đĩa. Đĩa còn lại phục vụ các thao tác đọc và ghi, nhưng thêm một lỗi nữa có thể làm toàn bộ mảng ngoại tuyến. Biểu đồ dung lượng trống hoặc kết quả kiểm tra sức khỏe ứng dụng thành công không thể cho bạn biết còn lại bao nhiêu bản sao của dữ liệu.

Mỗi daemon Linux tự đọc danh mục lưu trữ từ kernel của chính nó theo chu kỳ giám sát. Quy tắc tích hợp sẵn **Lưu trữ Linux bị suy giảm** mở một cảnh báo nghiêm trọng ngay khi xác nhận lỗi đầu tiên. Đối với mảng mirror RAID1, ba quan sát sau đây có thể xuất hiện trong cùng một sự cố.

| Quan sát từ kernel | Diễn giải cho người vận hành |
| --- | --- |
| `md0` báo cáo `degraded=1` và chỉ một trong hai thành viên đang đồng bộ | Mảng mirror đã mất khả năng dự phòng. |
| `nvme1` báo cáo `state=dead` | Linux không thể sử dụng bộ điều khiển đó nữa. |
| `nvme1n1` báo cáo `sectors=0` | Namespace hiện không cung cấp dung lượng khả dụng nào. |

Mở **Cảnh báo** để xác định node đang báo cáo. Với quyền đọc hệ thống, nút **Kiểm tra lưu trữ** sẽ đưa bạn trực tiếp đến thẻ **Lưu trữ** của máy chủ đó. Sử dụng `omnitron --json system --node <node-id>` để lấy cùng dữ liệu đó qua mesh đã xác thực. Lỗi từ kernel giúp xác định các thiết bị bị ảnh hưởng. Kỹ thuật viên phần cứng có thể dùng các quan sát đó để phân biệt ổ đĩa hỏng với sự cố ở khe cắm, bộ điều khiển hoặc bộ nguồn.

Các mẫu thu thập lặp lại sẽ cập nhật vào cùng một sự cố. Một node bị ngắt kết nối, một thiết bị không thể đọc được hoặc một mảng mirror vẫn đang dựng lại đều không thể xác nhận khôi phục. Một khi daemon quan sát thấy các thiết bị bị ảnh hưởng hoặc các mảng mirror liên quan đã được phục hồi, nó sẽ ghi nhận trạng thái chuyển tiếp sang đã giải quyết. Daemon khởi phát gửi các chuyển đổi nghiêm trọng thông qua alert sink đã cấu hình. Controller sẽ hiển thị sự cố khi node đồng bộ hóa. Hãy cập nhật controller trước, sau đó mới đến các node được giám sát. Các daemon cũ hơn có thể báo cáo dung lượng trống mà không báo cáo sức khỏe phần cứng.

## Tiến trình, sức khỏe và điều kiện tiên quyết khi khởi chạy {#process-health-and-start-prerequisites}

`stack list`, `stack status` và Console hiển thị vòng đời tiến trình tách biệt với sức khỏe ứng dụng. **Đang chạy** có nghĩa là các tiến trình kỳ vọng được quan sát thấy đang trực tuyến; điều đó không chứng minh các kiểm tra nghiệp vụ của chúng đã đạt. **Khỏe mạnh**, **Cảnh báo sức khỏe**, **Không khỏe mạnh** và **Không rõ sức khỏe** mô tả các kiểm tra đó. Một ứng dụng bị dừng có chủ đích sẽ có trạng thái sức khỏe là **Không chạy**, thay vì một lỗi thăm dò được suy diễn ra.

Chi tiết stack giữ nguyên thông tin về ứng dụng, node vật lý và các kiểm tra bị lỗi hoặc có cảnh báo. Một bản sao (replica) khỏe mạnh không thể che giấu một bản sao chưa được quan sát trên node khác. Các phép đo bị thiếu và các lần đọc từ owner/node bị lỗi vẫn giữ trạng thái không xác định. Các trình đọc stack cục bộ đồng thời dùng chung một kết quả quan sát từ owner, và một tiến trình bị thay thế trong quá trình đọc đó không thể kế thừa trạng thái sức khỏe của tiến trình trước. CLI và Console sử dụng cùng một kết quả đọc thông qua `stackHealthReading` và `healthLabel` từ `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Điều kiện tiên quyết khi khởi chạy** (`stack diagnose`) là một bước kiểm tra trước tách biệt, chỉ đọc: nó giải thích những gì quá trình khởi chạy sẽ yêu cầu hoặc thay đổi. Nó không khởi chạy ứng dụng và không thể xác lập trạng thái sức khỏe cho một lần khởi chạy trong tương lai.

## Quyền sở hữu hạ tầng của stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` và phần chẩn đoán stack của Console kiểm tra thẩm quyền cấp phát trước khi kiểm tra các dịch vụ được suy luận. Đối với quyền sở hữu hạ tầng dạng `controller` và `external`, mục **Quyền sở hữu hạ tầng** giải thích ai nắm quyền cấp phát/migration và mục **Kết nối ứng dụng** vẫn ở trạng thái **không xác định** cho đến khi khả năng kết nối tới endpoint, thông tin xác thực và schema thực sự được kiểm tra. Node không tạo các cơ sở dữ liệu hay container thay thế để làm cho kết quả đọc chuyển sang màu xanh. Các khai báo hạ tầng xung đột hoặc thiếu ràng buộc nguồn của controller sẽ chặn việc chẩn đoán với lý do cấu hình. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership).

## Kết nối RPC và sao chép dữ liệu {#rpc-connection-and-replication}

Chạy `omnitron node check <id>` hoặc mở **Nodes → Chẩn đoán**. Cả hai đều sử dụng cùng một kết quả đọc kết nối. Một ứng dụng đang chạy, một máy có thể truy cập qua SSH và một phiên RPC đã xác thực hoạt động bình thường là các quan sát tách biệt nhau.

Các khung nhìn stack và bản phát hành báo cáo **Đã quan sát danh mục** hoặc **Danh mục không khả dụng**. Trạng thái sau có nghĩa là controller không thể đọc được quyền sở hữu ứng dụng; nó không chứng minh máy chủ hay kênh truyền tải đang ngoại tuyến. Cấu trúc liên kết vẫn giữ node đó ở trạng thái **không xác định**, và `stack status` báo cáo danh mục của nó là **chưa quan sát được**. Sử dụng phần chẩn đoán node để phân biệt lỗi kết nối với việc process owner không khả dụng; quá trình sao chép dữ liệu vẫn có thể hoạt động trong khi danh mục ứng dụng không khả dụng.

| Quan sát | Ý nghĩa và bước tiếp theo |
| --- | --- |
| Kết nối trực tiếp / qua SSH | Có RPC heartbeat gần đây và thông tin xác thực dịch vụ đã được xác minh; hãy kiểm tra replication riêng |
| Đang mở / đang xác thực | Quá trình thiết lập kết nối đang diễn ra |
| Đã ngắt kết nối / đang thử lại | Đọc lỗi truyền tải, lỗi dọn dẹp, thời điểm thử lại tiếp theo và số lần thử |
| Heartbeat cũ | Không rõ khả năng kết nối hiện tại; một lần ping thành công trước đây không phải là tình trạng sức khỏe hiện tại |
| Đang bắt kịp | Quá trình chuyển phát đang hoạt động, nhưng mục chờ cũ nhất đã tồn tại ít nhất 60 giây |
| Chuyển phát hoạt động, không rõ tuổi hàng đợi | Một node cũ hơn báo cáo các xác nhận nhưng không thể chứng minh tuổi của hàng đợi; hãy nâng cấp node đó để xác minh độ trễ |
| Sao chép dữ liệu bị trễ | Có các mục đang chờ và chưa nhận được xác nhận nào trong 60 giây |
| Sao chép dữ liệu đang lỗi | Kiểm tra lỗi đọc, tiếp nhận hoặc xác nhận được báo cáo; các mục trong hàng đợi vẫn đang chờ xử lý |
| Không rõ trạng thái sao chép dữ liệu | Không có kết nối đã xác thực gần đây hoặc kết quả đọc replication mới nào khả dụng |

Master thường kéo dữ liệu mỗi 15 giây. **Đã đồng bộ** có nghĩa là hàng đợi trống. **Theo kịp tiến độ** đòi hỏi cả xác nhận gần đây lẫn mục chờ cũ nhất dưới 60 giây. Chỉ riêng một xác nhận mới không thể chứng minh điều này: một lượng tồn đọng lớn và cũ vẫn có thể đang trong quá trình bắt kịp. Các node cũ hơn không có bằng chứng về tuổi hàng đợi sẽ hiển thị **chuyển phát hoạt động, không rõ tuổi hàng đợi**, thay vì trạng thái đồng bộ màu xanh. Chi tiết chẩn đoán bao gồm `oldestPendingAgeMs`, `lastSyncAgeMs` cục bộ trên node (để tránh lệch đồng hồ), và `deliveryRatePerSecond` trên cửa sổ trượt 60 giây, bao gồm cả thời gian nhàn rỗi. Chỉ các hàng mới được xác nhận mới được tính vào; các xác nhận trùng lặp không làm mới tiến độ. Lỗi đọc cơ sở dữ liệu được lan truyền dưới dạng không khả dụng, không bao giờ hiển thị thành một hàng đợi trống. Trường `connected` kế thừa của slave đại diện cho kênh đẩy tùy chọn của nó và không phải là bằng chứng về quá trình sao chép do master điều phối. Một yêu cầu lấy trạng thái bị lỗi sẽ hiển thị là **không khả dụng**, kèm theo lý do.

Bộ chuyển tiếp telemetry tùy chọn có quan sát tường minh riêng, được CLI và Console diễn giải giống hệt nhau thông qua `relayReading(data)` từ `@omnitron-dev/omnitron/relay-reading`. Một controller sử dụng bộ tổng hợp cơ sở dữ liệu cục bộ sẽ báo cáo **cơ sở dữ liệu cục bộ** mà không cần kênh truyền tải từ xa. Relay bị dừng, thiếu đích đến, lỗi truyền tải hoặc các mục bị rớt vẫn hiển thị rõ. Các worker báo cáo **không áp dụng** vì nhật ký và metrics của chúng sử dụng outbox sao chép bền vững; hãy kiểm tra bằng chứng xác nhận của nó ở phần trên. Đây là phản hồi tường minh từ node, không bao giờ là sự suy diễn từ lỗi thiếu dịch vụ. Các node cũ hơn không có quy ước này, lỗi xác thực và lỗi đọc vẫn ở trạng thái **không khả dụng** kèm lý do, không tạo ra các bộ đếm giả dạng không mất mát dữ liệu.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Các sự kiện ngắt kết nối Netron và lỗi heartbeat kích hoạt việc kết nối lại với thời gian chờ tăng dần (backoff) từ 5 giây đến 2 phút. Quá trình dọn dẹp peer và SSH tunnel chạy độc lập và có thời hạn kết hợp là năm giây, nhờ đó một thao tác đóng bị kẹt không thể vô hiệu hóa các lần thử lại. Một kết nối thay thế sẽ thực hiện xác thực lại từ đầu. `authenticated` chỉ trở thành true sau khi peer đó chấp nhận thông tin xác thực dịch vụ và sẽ đặt lại khi ngắt kết nối. Phản hồi từ peer cũ không thể ghi đè trạng thái của nó hoặc xác nhận công việc mới. Các thao tác RPC không được phát lại ngầm; chỉ những thao tác có tính lũy đẳng và được đánh dấu cho phép thử lại tường minh mới tham gia cơ chế thử lại.

`OmnitronNodes.getMeshStatus()` bao gồm `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` và `lastPullAt`. Các dấu thời gian này mô tả các quan sát tại thời điểm kiểm tra, không phải sự đảm bảo giữa các lần thăm dò. Console làm mới hộp thoại chẩn đoán đang mở mỗi năm giây và tạm dừng các yêu cầu khi hộp thoại bị ẩn hoặc đang bận.

## Các dịch vụ truyền thống và công việc đã hoàn thành {#classic-services-and-completed-work}

Các ứng dụng được khởi chạy thông qua `script` khai báo `readiness` trong mục ecosystem của chúng. Nếu không có khai báo này, chúng vẫn ở trạng thái `degraded` với mã `readiness_not_configured`: chỉ riêng trạng thái `online` không xác lập tính sẵn sàng. Các ứng dụng bootstrap gốc sử dụng `hooks.onHealthCheck`; các probe HTTP tùy chọn có thể bổ sung cho đánh giá đó.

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

Một probe HTTP yêu cầu mã trạng thái kỳ vọng (mặc định là 200), từ chối chuyển hướng và tùy chọn khớp chính xác các trường JSON ở cấp cao nhất. Cách này kiểm tra một hợp đồng đã khai báo, chứ không phải toàn bộ các nghiệp vụ vận hành. Dùng `/` không kèm `expect` cho frontend; dùng các trường theo miền nghiệp vụ cho dịch vụ. Phản hồi được giới hạn ở mức 64 KiB; dữ liệu chẩn đoán không bao giờ bao gồm nội dung phản hồi hoặc chuỗi truy vấn URL. Thông tin xác thực trong URL bị từ chối.

Đối với một background worker truyền thống, hãy khai báo một probe `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Báo cáo **sau khi công việc thực sự hoàn thành**, không báo cáo theo bộ đếm thời gian độc lập với công việc đó:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Khi gặp lỗi, cần phát trạng thái `unhealthy` kèm tên các kiểm tra thất bại và gợi ý khắc phục. Một báo cáo `degraded` ban đầu có thể giải thích rằng chu kỳ đầu tiên vẫn đang chờ xử lý. Hãy chờ (await) từng lần ghi; hàm trợ giúp sẽ thay thế một cách nguyên tử một tệp có quyền mode-0600. Đây là thao tác không tác dụng bên ngoài bộ giám sát khi không có đường dẫn báo cáo nào được cấu hình. Không có heartbeat khỏe mạnh tự động. Đặt giới hạn độ tươi mới đủ bao phủ công việc thực tế cộng với khoảng thời gian nhàn rỗi bình thường của nó; báo cáo bị thiếu, quá hạn, sai định dạng hoặc có dấu thời gian trong tương lai sẽ làm kiểm tra tính sẵn sàng thất bại.

Omnitron truyền `OMNITRON_HEALTH_FILE` (được phân giải theo `cwd` của ứng dụng) và một `OMNITRON_RUN_ID` mới vào mỗi lần khởi chạy truyền thống. Các wrapper phải kế thừa những biến này. Báo cáo từ một lần khởi chạy trước đó sẽ bị từ chối. Các ngôn ngữ khác có thể xuất bản một cách nguyên tử theo cùng hợp đồng JSON UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` là thời gian Unix tính bằng mili-giây tại thời điểm hoàn thành; hãy dùng thời gian thực tế, không dùng giá trị ví dụ này. Báo cáo chấp nhận từ 1–32 kiểm tra có đặt tên và tối đa 64 KiB. Liên kết tượng trưng và các tệp đặc biệt bị từ chối. Một lỗi tổng thể không thể bị che giấu bởi các kiểm tra đạt yêu cầu. Các bootstrap worker sử dụng health hook của Titan thay cho tệp heartbeat.

Các phép đo được thực hiện theo nhu cầu bởi các trình đọc sức khỏe. Các lượt đọc đồng thời dùng chung một probe; kết quả được lưu đệm theo `intervalMs` (mặc định 5 giây). Cấu hình thay đổi hoặc lần khởi chạy mới sẽ làm mất hiệu lực bộ đệm đó. Các chuyển đổi trạng thái tạo ra sự kiện log daemon `application.readiness.changed`. Lệnh CLI `health`, các probe `health-check` được khai báo và Console đều sử dụng cùng các phép đo này. Sau khi thêm khai báo heartbeat, hãy khởi động lại worker của nó để nhận các biến kênh.

### Bản phát hành bất biến {#immutable-releases}

Người vận hành có thể thêm kiểm tra tính sẵn sàng qua HTTP mà không cần chỉnh sửa bản phát hành đã cài đặt. Trong `~/.omnitron/config.json` của node, `applicationReadiness` ánh xạ chính xác tên ứng dụng đủ điều kiện sang cùng hợp đồng probe đó. Ví dụ:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Hãy hợp nhất trường này vào cấu hình daemon hiện có; không thay thế các thiết lập khác. Một lần khởi động lại daemon có kiểm soát sẽ kích hoạt nó. Ký tự đại diện và việc chèn heartbeat bị từ chối. Đây là cơ chế dự phòng khi ứng dụng chưa có khai báo sẵn sàng; khai báo thuộc về chính ứng dụng sẽ được ưu tiên hơn. Sức khỏe miền nghiệp vụ gốc luôn được bảo toàn. Một bản phát hành ứng dụng mới nên tự khai báo hợp đồng của riêng mình, cho phép gỡ bỏ cấu hình dự phòng của người vận hành này trong quá trình triển khai thông thường.

## Trạng thái container và ý định của stack {#container-state-and-stack-intent}

Chỉ báo Docker đọc dữ liệu từ Docker và sổ đăng ký stack cục bộ. Các container của một stack cục bộ đang bật hoặc đang chạy là bắt buộc: các container bị thiếu hoặc đã dừng sẽ làm kiểm tra sức khỏe thất bại. Các healthcheck ở trạng thái không khỏe mạnh/đang khởi động vẫn được hiển thị rõ ràng. Một container đã dừng sạch sẽ thuộc về một stack cục bộ đã biết là bị vô hiệu hóa sẽ được báo cáo là không hoạt động có chủ đích; healthcheck thất bại cũ của nó không bị coi là lỗi hiện tại. Cơ chế này không bao giờ khởi động, xóa hoặc tạo lại container. Một container đã dừng bị bỏ sót khỏi **danh mục reconciler hiện tại** của stack đang hoạt động sẽ được báo cáo là đã ngừng sử dụng. Chỉ riêng tên stack trùng khớp không thể chứng minh trạng thái ngừng sử dụng. Một container đã ngừng sử dụng nhưng vẫn đang chạy vẫn là một cảnh báo, và các container bắt buộc bị thiếu vẫn khiến kiểm tra thất bại.

Quyền sở hữu không xác định là một cảnh báo, không phải bằng chứng cho thấy một container là không cần thiết. Cấu hình chưa được nạp, các stack chưa đăng ký và các lượt đọc trạng thái mong muốn thất bại vẫn được giữ hiển thị rõ ràng. Hãy kiểm tra cấu hình dự án, quá trình khởi động stack và log container trước khi thay đổi ý định vận hành. Việc Docker không khả dụng sẽ làm chỉ báo thất bại ngay cả khi trạng thái reconciler được lưu đệm từng báo cáo sẵn sàng. Mọi lý do thất bại đồng thời đều được giữ lại.

## Trạng thái sẵn sàng theo miền nghiệp vụ {#domain-readiness}

Trạng thái tiến trình và trạng thái sẵn sàng trả lời hai câu hỏi khác nhau. `online` nghĩa là tiến trình được giám sát đang chạy. Một worker có event loop hoạt động bình thường vẫn có thể không ghi được dữ liệu hoặc không hoàn thành được nghiệp vụ của mình.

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

Đặt tên rõ phụ thuộc hoặc luồng bị lỗi. Bao gồm mã lỗi ổn định, điều kiện quan sát được, tác động lên dịch vụ và bước kiểm tra hữu ích tiếp theo. Trả về các thông tin này trong `checks[].message`; một đối tượng `details` riêng tư sẽ không được chuyển tiếp dưới dạng các kiểm tra chẩn đoán. Daemon sẽ thêm tiền tố tên ứng dụng/tiến trình và truyền tải chính những thông điệp đó tới `omnitron health <app>` và chế độ xem sức khỏe ứng dụng trên Console.

- Kiểm tra công việc thành công và độ tươi mới, chứ không chỉ riêng khả năng kết nối. Redis có thể trả lời `PING` trong khi vẫn từ chối lệnh ghi vì lỗi OOM; một bộ thu thập có thể nhận sự kiện mà không commit được bất kỳ sự kiện nào.
- Tính đến mọi luồng bắt buộc. Kết quả bị thiếu, chu kỳ quá hạn và câu trả lời không thể đọc được không được phép trở thành trạng thái khỏe mạnh thông qua danh sách rỗng hoặc trạng thái mặc định.
- Bảo toàn kết luận thất bại của worker khi chuyển đổi từ một cấu trúc sức khỏe cũ hơn. Không nâng mức trạng thái lên chỉ vì bộ chuyển đổi không xác định được nguyên nhân.
- Ghi log các chuyển đổi thất bại và phục hồi bằng logger có cấu trúc của Titan. Bao gồm định danh tài nguyên và bằng chứng, lược bỏ các lần thăm dò khỏe mạnh không thay đổi, và tránh thông tin bí mật cũng như payload yêu cầu thô.
- Chỉ khôi phục trạng thái khỏe mạnh sau khi công việc bắt buộc đã thành công. Việc kết nối lại một nguồn dữ liệu có thể khiến một cửa sổ dữ liệu bị thiếu hụt trong vài phút; hãy giữ nguyên giải thích đó cho đến khi cửa sổ dữ liệu có thể sử dụng được. Không xóa bỏ bằng chứng lỗi hoặc tự bịa ra dữ liệu bị thiếu.

Để xác minh các bảng, cột và khóa ngoại PostgreSQL bắt buộc trong quá trình khởi động mà không kéo theo runtime của daemon Omnitron, hãy import trình kiểm tra schema độc lập từ `@omnitron-dev/omnitron/readiness` (được xuất lại từ `@omnitron-dev/titan-database/readiness`):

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

Đối với các thử nghiệm đã đăng ký, hãy đặt các bộ chuyển đổi chẩn đoán bên ngoài các artifact bất biến của worker. Xác minh các artifact đã ghim trước và sau khi kích hoạt, và chỉ khởi động lại worker bị ảnh hưởng. Quá trình phục hồi vận hành không được âm thầm tạo ra một bản triển khai mới dưới một định danh thử nghiệm hiện có.

## Giám sát bảo trì bằng cùng một hợp đồng sức khỏe {#supervise-maintenance-with-the-same-health-contract}

Khai báo tác vụ bảo trì hạ tầng như một ứng dụng ecosystem khi nó cần một vòng đời độc lập. Sử dụng Titan Scheduler cho chu kỳ lặp, ngăn chặn chồng chéo và tắt ứng dụng an toàn. Trả về các kiểm tra có đặt tên qua `onHealthCheck`, để CLI và Console báo cáo cùng một chính sách, lần thực thi hoàn tất gần nhất, dung lượng phụ thuộc và hành động khắc phục. Chỉ riêng một nhịp kích hoạt của bộ lập lịch không phải là bằng chứng cho thấy thao tác đó đã thành công.

Đối với một pipeline luồng bền vững, một chính sách dọn dẹp an toàn cần cả ranh giới độ tuổi lẫn xác nhận đã xử lý từ mọi nhóm consumer. Kiểm tra vị trí của từng nhóm và các mục đang chờ xử lý một cách nguyên tử cùng với thao tác xóa; một ranh giới được tính từ lần quan sát trước có thể đã lỗi thời. Từ chối dọn dẹp khi consumer nhật ký bắt buộc bị thiếu. Giới hạn khối lượng công việc mỗi chu kỳ và thử lại bằng cách tính lại ranh giới sau một phản hồi bị thất lạc. Mặc định đặt thành phần bảo trì tái sử dụng ở chế độ chỉ quan sát; biến việc xóa chủ động thành một chính sách triển khai tường minh.

Khả năng phục hồi dung lượng phải luôn thực hiện được ngay cả khi các lệnh ghi thông thường bị từ chối. Ví dụ, việc cắt tỉa luồng nội tuyến gắn với `XADD` không thể giải phóng bộ nhớ khi Redis từ chối toàn bộ lệnh ghi do lỗi OOM. Hãy kiểm thử tác vụ dọn dẹp độc lập dưới đúng điều kiện lỗi thực tế đó, cũng như với các mục đang chờ xử lý, tồn đọng chưa đọc, nhiều consumer và tình huống tạo consumer mới giữa thời điểm quan sát và thực thi. Một chỉ báo dung lượng phải đọc ngân sách ghi và duy trì trạng thái lỗi cho đến khi công việc hữu ích hoạt động trở lại.

Ghi log các chuyển đổi trạng thái và bản tóm tắt công việc có giới hạn, không ghi mọi lần thăm dò thành công. Hiển thị chế độ chỉ quan sát và tác vụ dọn dẹp bị chặn dưới dạng trạng thái sẵn sàng suy giảm, kèm lý do dữ liệu được giữ lại. Tách biệt phần bảo trì khỏi các artifact ứng dụng bất biến khi việc thay đổi chính sách vận hành không được phép làm thay đổi bản triển khai đã đăng ký của một thử nghiệm. Đồng thời ghi tài liệu về các giới hạn lưu giữ của chính producer; một bộ bảo vệ bảo trì không thể cam kết các đảm bảo mạnh hơn toàn bộ pipeline.

## Một hợp đồng độc lập với tầng truyền tải {#one-transport-independent-contract}

Import từ `@omnitron-dev/omnitron/diagnostics`, hoặc từ `@omnitron-dev/titan/diagnostics` trong một ứng dụng Titan độc lập.

- `DiagnosticFinding`: `id` ổn định, mức độ nghiêm trọng, tiêu đề, bằng chứng và biện pháp khắc phục tùy chọn.
- `DiagnosticEvent`: một finding kèm theo `eventId`, dấu thời gian, nguồn phát, trạng thái phát sinh/đã giải quyết, và các định danh tương quan/tài nguyên tùy chọn.
- `DiagnosticSink.deliver(event)`: trả về biên nhận đã vào hàng đợi/trùng lặp hoặc từ chối.
- `describeError`: định dạng nguyên nhân lồng nhau có giới hạn và an toàn trước vòng lặp tham chiếu, bao gồm `AggregateError` và mã lỗi của trình điều khiển cơ sở dữ liệu. `describeError(error, 0, sensitiveValues)` cũng che giấu các giá trị thông tin xác thực được cung cấp trước khi cắt ngắn thông điệp hoặc các nguyên nhân lồng nhau; hãy dùng hàm này khi lỗi của tiến trình con có thể chứa thông tin xác thực dưới dạng đối số vị trí.
- `sanitizeDiagnostic`: xác thực hợp đồng, lọc theo danh sách cho phép các trường, che giấu các dạng thông tin xác thực phổ biến và giới hạn kích thước văn bản/bằng chứng trước khi chuyển giao.

Chỉ gửi các sự kiện thực tế về mặt vận hành. Việc che giấu thông tin xác thực là một lớp phòng vệ, không phải sự cho phép để đưa vào nội dung yêu cầu, dữ liệu cá nhân, giá trị SQL trực tiếp hoặc siêu dữ liệu tùy ý. Stack thô, header và các đối tượng payload không được bộ chuyển đổi chuyển tiếp.

## Bộ chuyển đổi thông báo Titan tùy chọn {#optional-titan-notification-adapter}

Các tích hợp dành riêng cho từng trình nhắn tin được tách biệt có chủ đích. Cầu nối phổ quát sử dụng một tầng truyền tải `titan-notifications` đã cấu hình, cùng hàng đợi, chính sách thử lại và DLQ của nó. Nó không tạo ra cơ chế phân phối cạnh tranh nào và không gửi bất kỳ thứ gì cho đến khi được kết nối và gọi một cách tường minh.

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

Đăng ký consumer trước khi phát hành thông điệp. Thông điệp sử dụng kiểu `operational.diagnostic` và siêu dữ liệu `schemaVersion: 1`. Kênh mặc định là `diagnostics.operational`; các sự kiện mức nghiêm trọng/lỗi yêu cầu mức ưu tiên khẩn cấp/cao. Cơ chế khử trùng lặp sử dụng định danh sự kiện và trạng thái chuyển đổi với cửa sổ truyền tải 24 giờ. Hãy tái sử dụng cùng một định danh qua các lần thử lại. Việc phân phối ngoài cửa sổ đó có thể gây trùng lặp, và bên nhận phải duy trì tính bất biến lặp (idempotent). Biên nhận đã vào hàng đợi chỉ xác nhận phía broker. Việc xác nhận của consumer, các lần thử lại và xử lý DLQ quyết định quá trình phân phối tiếp theo; không có đảm bảo giao nhận chính xác một lần đầu cuối nào được cam kết.

`DiagnosticDeliveryError` có nghĩa là không có consumer hoặc lượt phát hành chưa được xác nhận. Một luồng thất bại sẽ từ chối toàn bộ lượt fan-out, ngay cả khi các luồng khác đã chấp nhận nó. Hãy thử lại với cùng định danh sự kiện: các luồng đã xác nhận sẽ khử trùng lặp lần thử lại, trong khi các luồng thất bại có thể tiếp nhận nó. Lỗi Redis và các xác nhận không hợp lệ không bao giờ bị tính là bản trùng lặp. Nguyên nhân từ tầng truyền tải được giữ lại kèm bước che giấu thông tin xác thực, kể cả khi một bộ quan sát lỗi gặp sự cố song song với quá trình phát hành. Điều này cho phép một durable producer hiện có giữ lại bản ghi đang chờ xử lý của mình cho đến khi mọi luồng phù hợp đều xác nhận sự kiện.

Các khóa khử trùng lặp tường minh giữ nguyên dấu câu thông qua mã hóa phần trăm. Khi nâng cấp, các khóa trước đây từng bị thay đổi bằng cách thay thế dấu gạch dưới sẽ bắt đầu một cửa sổ khử trùng lặp mới trên broker. Tính bất biến lặp ở phía consumer phải bao quát cả các lần thử lại vượt qua ranh giới triển khai đó.

## Kết nối alert outbox hiện có của Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` chuyển đổi payload của `monitoring.alertSink` sang hợp đồng dùng chung. Hãy gọi hàm này từ phương thức được công khai đã cấu hình làm alert sink của bạn. Nó bảo toàn các định danh ổn định qua các lần thử lại và tạo ra các định danh sự kiện tách biệt cho trạng thái kích hoạt và đã giải quyết.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Alert outbox hiện chỉ chuyển tiếp các chuyển đổi cảnh báo nghiêm trọng tới các sink đã cấu hình. Bộ chuyển đổi này không tự động chuyển tiếp toàn bộ dòng log hay các phát hiện tại thời điểm chạy. Dấu thời gian của nó ghi nhận thời điểm tiếp nhận tại bộ chuyển đổi; định danh cảnh báo ban đầu vẫn sẵn có để đối chiếu tương quan. Định tuyến trình nhắn tin, thông tin xác thực, chính sách người nhận và quy trình leo thang là trách nhiệm của consumer cần bổ sung riêng.

## Danh sách kiểm tra tiêm lỗi {#failure-injection-checklist}

Kiểm thử trường hợp bị từ chối truy cập, cơ sở dữ liệu không thể kết nối, lỗi khôi phục (rollback), thiếu consumer cảnh báo, trình xử lý sự kiện bị từ chối và khả năng phục hồi sau mỗi lỗi tạm thời. Kiểm tra nguyên nhân gốc, trạng thái sức khỏe và mã thoát, sau đó xác minh rằng các lần thử lại không lặp lại những tác động đã được commit. [Các đảm bảo migration](migrations.md) mô tả các ranh giới giao dịch và checksum được sử dụng bởi tất cả các tầng của framework.


## Cạn kiệt lưu trữ và quyền sở hữu thực thi {#storage-exhaustion-and-execution-ownership}

Một thao tác ghi trạng thái nền bị lỗi sẽ được quan sát ngay lập tức và được tiến trình sở hữu thường trú (resident owner) lưu giữ lại. Nó không trở thành một lỗi promise rejection chưa được xử lý. Các snapshot của tiến trình sở hữu báo cáo số lượt ghi đang chờ, số lần ghi thất bại và lỗi lưu trữ bền vững hiện tại; `execution.state-persistence` cung cấp thông tin phát hiện tương tự trong trạng thái sức khỏe của CLI và Console. Một thao tác chụp snapshot **đầy đủ** hoặc xóa thành công sau đó có thể khôi phục độ bền vững cho trạng thái hiện tại. Cho đến lúc đó, thao tác đẩy trạng thái của tiến trình sở hữu sẽ từ chối và không thể chứng nhận tắt máy sạch.

Chỉ báo sức khỏe `log-sinks` báo cáo các lỗi đích ở backend và khoảng trống byte. `execution.log-sinks` báo cáo bằng chứng tương đương của tiến trình sở hữu thường trú. Các journal đang hoạt động bình thường vẫn tiếp tục nhận bản ghi khi một đích khác bị đầy. Các lần ghi thành công sau đó không xóa đi các byte chưa được xác nhận hoặc đã bị mất trước đó, và văn bản lỗi transport tùy chỉnh được loại trừ khỏi phản hồi kiểm tra sức khỏe. Hãy kiểm tra dung lượng sink và các journal được lưu giữ trước khi đưa ra khẳng định về tính đầy đủ của dữ liệu lịch sử.

Chỉ riêng mã thoát bằng 0 từ backend không chứng minh được rằng nền tảng đã tắt có chủ đích. Khi tiến trình sở hữu không còn nữa, bộ giám sát (supervisor) yêu cầu một biên nhận `clean:true` khớp với PID tiến trình sở hữu mà nó đã quan sát và phiên khởi động máy chủ hiện tại trước khi thoát ở trạng thái đã dừng. Một biên nhận bẩn, bị thiếu hoặc đã cũ sẽ giữ guardian ở trạng thái bị chặn kèm theo lý do đối soát; nó không bao giờ khởi chạy một tiến trình sở hữu khác đè lên các tiến trình ứng dụng vẫn đang tồn tại. Nếu không thể ghi tệp trạng thái của chính bộ giám sát, trạng thái riêng tư của nó sẽ giữ lỗi lưu trữ bền vững đó trong bộ nhớ.
