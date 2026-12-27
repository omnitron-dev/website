---
id: "vi/omnitron/diagnostics"
slug: "/vi/docs/omnitron/diagnostics"
title: "Chẩn đoán vận hành"
description: "Diễn giải một phát hiện chẩn đoán, truy vết bằng chứng và xác minh quá trình khôi phục trong CLI hoặc Console."
locale: "vi"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3325f5d51a32fb31"
---

# Chẩn đoán vận hành {#operational-diagnostics}

Một kết quả chẩn đoán phải cho biết điều gì đã lỗi, những gì đã được quan sát thấy và điều gì có thể khôi phục dịch vụ. Omnitron sử dụng cùng một hợp đồng phát hiện (finding contract) trong các lệnh, trạng thái sức khỏe runtime và bộ điều hợp thông báo. Việc ghi nhận được sự cố không đồng nghĩa với đã khôi phục, và việc broker tiếp nhận thông điệp không đồng nghĩa với việc một người đã nhận được tin nhắn.

`doctor` kiểm tra toàn bộ schema cơ sở dữ liệu nội bộ, bao gồm cả bảng `metrics_samples` của Titan. Bước kiểm tra kiểu (typecheck) thông thường trong bộ kiểm thử xác minh rằng danh sách bảng bắt buộc bao gồm cả các bảng của module kế thừa cũng như các bảng riêng của Omnitron. Việc thiếu bảng metrics là một phát hiện lỗi cơ sở dữ liệu, chứ không phải một biểu đồ trống ở trạng thái bình thường.

## Điều tra sự cố {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

Phần chẩn đoán nút trên Console hiển thị các chỉ báo sức khỏe giống như CLI. Chỉ báo `runtime-diagnostics` giữ lại các lỗi runtime chưa được giải quyết. Mở rộng mục **Bằng chứng và khôi phục** để xem nguyên nhân, số lần xuất hiện và các bước tiếp theo; liên kết nhật ký vẫn giữ nguyên nút đang được chọn. Khi chuyển đổi nút, các thông số đo của nút trước đó sẽ bị xóa ngay lập tức. Hộp thoại hiển thị trạng thái đang tải cho đến khi nút được chọn phản hồi, và một yêu cầu cũ hơn không thể ghi đè lên kết quả kiểm tra mới hơn.

| Ranh giới lỗi | Bằng chứng và phản hồi |
| --- | --- |
| Tiến trình ứng dụng | Titan phân loại các lỗi vận hành và kiểm soát việc tắt tiến trình; Omnitron giám sát trạng thái tiến trình và thu thập nhật ký |
| Tiến trình daemon | Các rejection chưa được xử lý, ngoại lệ chưa được bắt và lỗi khởi động đều tạo ra chẩn đoán có cấu trúc và đã được ẩn thông tin nhạy cảm |
| Tác vụ theo lịch | Dọn dẹp phiên, thu thập metrics, đánh giá cảnh báo, heartbeat của cụm (fleet), xoay vòng nhật ký và nhân bản giữ nguyên trạng thái lỗi cho đến khi có một lần chạy thành công |
| Thành phần phụ thuộc khi khởi động | Migration thất bại, thiếu đăng ký bộ lập lịch, telemetry, trace và bầu chọn leader vẫn hiển thị trong trạng thái sức khỏe |
| Cơ sở dữ liệu | Lỗi từ chối truy vấn, nguyên nhân lồng nhau, mã lỗi driver, lỗi transaction/rollback và tính toàn vẹn của migration vẫn phân biệt được rõ ràng |
| Bộ quan sát sự kiện | Lỗi bất đồng bộ thông thường và wildcard được truyền tới bên gọi; lỗi bộ quan sát vòng đời thông báo làm suy giảm trạng thái sức khỏe mà không gửi lại các tin nhắn đã giao |
| Gửi cảnh báo | Outbox cảnh báo hiện có giữ lại các chuyển trạng thái đang chờ và ghi nhận lỗi gửi, bao gồm cả trường hợp thiếu consumer |
| Phương thức truyền tải thông báo | Bộ điều hợp chẩn đoán phân biệt được trạng thái đang xếp hàng, trùng lặp, consumer không khả dụng và phát hành thất bại |

Sức khỏe runtime là một bản chiếu giới hạn (bounded projection) của tiến trình daemon này, không phải một kho lưu trữ sự kiện bền vững thứ hai. Nó lưu giữ tối đa 100 mã chẩn đoán đang hoạt động và đếm số lần lặp lại. Nhật ký của daemon mới là bản ghi bền vững. Các bản ghi bị loại bỏ do đầy bộ đệm được báo cáo là mất phạm vi bao phủ của bản chiếu; việc khởi động lại sẽ xóa trạng thái cục bộ của tiến trình, không xóa nhật ký. Các lỗi chưa được xử lý không tự động được tuyên bố là đã khôi phục. Các tác vụ định kỳ chỉ xóa phát hiện lỗi của chính chúng sau lần thực thi thành công tiếp theo.

Ranh giới stderr khẩn cấp sử dụng cơ chế ghi đồng bộ gốc (native synchronous write). Đĩa đầy, pipe đã đóng hoặc descriptor không thể ghi sẽ không thể phát sinh lỗi stream chưa được xử lý và làm chấm dứt tiến trình chủ trong lúc nó đang báo cáo một lỗi khác. Các lần ghi thất bại giữ lại số lần đếm, lỗi gần nhất và dấu thời gian trong trạng thái sức khỏe `runtime-diagnostics`, ngay cả sau khi phát hiện lỗi ban đầu đã được giải quyết. Những bản ghi này nằm trong bộ nhớ giới hạn; bộ nhớ lưu trữ không khả dụng đồng nghĩa với việc chúng không được ghi lại một cách bền vững. Lần xuất dữ liệu thành công tiếp theo sẽ xóa lỗi xuất hiện tại, trong khi bộ đếm lỗi vẫn được giữ nguyên. Trạng thái sức khỏe sink của Titan logger và nhật ký bền vững (durable log journal) tự báo cáo các lỗi bất đồng bộ và xác nhận commit của riêng chúng; việc tiếp nhận một lời gọi ghi nhật ký không chứng minh được rằng dữ liệu đã được lưu bền vững.

Bộ giám sát tiến trình quan sát các ngoại lệ mà không thay thế chính sách tắt tiến trình của Titan. Một ngoại lệ nghiêm trọng không trở nên an toàn chỉ nhờ việc ghi nhật ký lại. Trạng thái khỏe mạnh cũng không chứng minh tính đúng đắn của ứng dụng: hãy đăng ký các bước kiểm tra sức khỏe theo miền nghiệp vụ và theo dõi phạm vi bao phủ của chúng. Các daemon cũ hơn không có chỉ báo runtime sẽ xuất hiện dưới dạng phạm vi chưa được kiểm tra trong `doctor`.

## Máy chủ đang chạy với ổ đĩa bị lỗi {#host-storage-health}

*Có từ phiên bản Omnitron 0.4.15.*

Một máy chủ vẫn có thể tiếp tục trả lời các yêu cầu sau khi mất một nhánh của mảng mirror hai ổ đĩa. Ổ đĩa còn lại đảm nhận các thao tác đọc và ghi, nhưng chỉ cần thêm một sự cố nữa là toàn bộ mảng đĩa có thể ngừng hoạt động. Biểu đồ dung lượng trống hoặc kết quả kiểm tra sức khỏe ứng dụng thành công không thể cho bạn biết còn lại bao nhiêu bản sao của dữ liệu.

Mỗi daemon Linux tự đọc danh mục lưu trữ từ kernel theo chu kỳ giám sát. Quy tắc tích hợp sẵn **Linux storage degraded** (lưu trữ Linux suy giảm) sẽ mở một cảnh báo nghiêm trọng ngay ở lỗi được xác nhận đầu tiên. Đối với mảng mirror RAID1, ba quan sát sau đây có thể xuất hiện trong cùng một sự cố.

| Quan sát từ kernel | Diễn giải cho người vận hành |
| --- | --- |
| `md0` báo cáo `degraded=1` và một trong hai thành viên đang đồng bộ | Mảng mirror đã mất tính dự phòng. |
| `nvme1` báo cáo `state=dead` | Linux không thể sử dụng bộ điều khiển đó được nữa. |
| `nvme1n1` báo cáo `sectors=0` | Namespace hiện không cung cấp được dung lượng khả dụng nào. |

Mở **Cảnh báo** (**Alerts**) để xác định nút đang gửi báo cáo. Với quyền đọc hệ thống, **Kiểm tra lưu trữ** (**Inspect storage**) sẽ đưa bạn thẳng đến tab **Lưu trữ** (**Storage**) của máy chủ đó. Sử dụng `omnitron --json system --node <node-id>` để lấy cùng dữ liệu đó qua mạng lưới mesh đã xác thực. Lỗi từ kernel giúp xác định các thiết bị bị ảnh hưởng. Kỹ thuật viên phần cứng có thể dựa vào các quan sát đó để phân biệt lỗi ổ đĩa với các sự cố ở khe cắm, bộ điều khiển hoặc nguồn điện.

Các mẫu đo lặp lại sẽ cập nhật vào cùng một sự cố. Một nút bị mất kết nối, một thiết bị không đọc được hoặc một mảng mirror vẫn đang tái tạo dữ liệu (rebuild) không thể xác nhận đã khôi phục. Ngay khi daemon quan sát thấy các thiết bị bị ảnh hưởng hoặc các mảng mirror liên quan đã phục hồi, nó sẽ ghi nhận một chuyển trạng thái đã giải quyết. Daemon phát sinh sự cố sẽ gửi các chuyển trạng thái nghiêm trọng thông qua alert sink đã cấu hình. Controller hiển thị sự cố khi nút thực hiện đồng bộ. Hãy cập nhật controller trước, sau đó mới đến các nút được giám sát. Các daemon cũ hơn có thể báo cáo dung lượng trống mà không báo cáo sức khỏe phần cứng.

## Tiến trình, tình trạng sức khỏe và điều kiện tiên quyết khi khởi động {#process-health-and-start-prerequisites}

`stack list`, `stack status` và Console hiển thị vòng đời tiến trình tách biệt với tình trạng sức khỏe ứng dụng. **Đang chạy** (**Running**) có nghĩa là các tiến trình kỳ vọng được quan sát thấy đang trực tuyến; điều đó không chứng minh các kiểm tra miền nghiệp vụ của chúng đã đạt. **Khỏe mạnh** (**Healthy**), **Cảnh báo sức khỏe** (**Health warning**), **Không khỏe mạnh** (**Unhealthy**) và **Không rõ sức khỏe** (**Health unknown**) mô tả các kiểm tra đó. Một ứng dụng bị dừng có chủ đích sẽ có tình trạng sức khỏe là **Không chạy** (**Not running**), thay vì một lỗi thăm dò tự suy diễn.

Chi tiết stack giữ nguyên thông tin ứng dụng, nút vật lý và các kiểm tra bị lỗi hoặc có cảnh báo. Một bản sao (replica) khỏe mạnh không thể che giấu một bản sao chưa quan sát được trên nút khác. Các phép đo bị thiếu và các lượt đọc tiến trình chủ/nút bị lỗi vẫn giữ trạng thái không rõ. Các trình đọc stack cục bộ đồng thời dùng chung một lần quan sát từ tiến trình chủ, và một tiến trình bị thay thế trong lúc đọc sẽ không thể kế thừa trạng thái sức khỏe của tiến trình trước đó. CLI và Console sử dụng cùng một kết quả đọc này.

**Điều kiện tiên quyết khi khởi động** (`stack diagnose`) là một bước kiểm tra trước (preflight) tách biệt và chỉ đọc: nó giải thích những gì việc khởi động sẽ yêu cầu hoặc thay đổi. Lệnh này không khởi động ứng dụng và không thể xác lập trạng thái sức khỏe cho một lần chạy trong tương lai.

## Quyền sở hữu hạ tầng của stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` và tính năng chẩn đoán stack trên Console kiểm tra thẩm quyền cấp phát trước khi kiểm tra các dịch vụ được suy luận. Đối với quyền sở hữu hạ tầng kiểu `controller` và `external`, mục **Quyền sở hữu hạ tầng** (**Infrastructure ownership**) giải thích bên nào nắm quyền cấp phát/migration và mục **Kết nối ứng dụng** (**Application connections**) vẫn ở trạng thái **không rõ** (**unknown**) cho đến khi khả năng kết nối tới endpoint, thông tin xác thực và schema thực sự được kiểm tra. Nút không tự tạo cơ sở dữ liệu hay container thay thế để làm cho kết quả đọc đó chuyển sang màu xanh. Các khai báo hạ tầng xung đột hoặc thiếu liên kết nguồn từ controller sẽ chặn quá trình chẩn đoán kèm theo lý do cấu hình. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership).

## Kết nối RPC và nhân bản dữ liệu {#rpc-connection-and-replication}

Chạy `omnitron node check <id>` hoặc mở **Nodes → Diagnostics**. Cả hai đều sử dụng cùng một kết quả đọc kết nối. Một ứng dụng đang chạy, một máy có thể truy cập qua SSH và một phiên RPC đã xác thực đang hoạt động là các quan sát riêng biệt.

Chế độ xem stack và bản phát hành báo cáo **Đã quan sát danh mục** (**Inventory observed**) hoặc **Danh mục không khả dụng** (**Inventory unavailable**). Trạng thái sau có nghĩa là controller không thể đọc được quyền sở hữu ứng dụng; nó không chứng minh máy chủ hoặc tầng truyền tải đang ngoại tuyến. Sơ đồ topo vẫn giữ nút đó ở trạng thái **không rõ** (**unknown**), và `stack status` báo cáo danh mục của nó là **chưa quan sát được** (**unobserved**). Hãy sử dụng phần chẩn đoán nút để phân biệt lỗi kết nối với trường hợp tiến trình chủ không khả dụng; quá trình nhân bản vẫn có thể tiếp tục hoạt động ngay cả khi danh mục ứng dụng không khả dụng.

| Quan sát | Ý nghĩa và bước tiếp theo |
| --- | --- |
| Đã kết nối trực tiếp / qua SSH | Có RPC heartbeat gần đây và thông tin xác thực dịch vụ đã được xác minh; kiểm tra riêng quá trình nhân bản |
| Đang mở / đang xác thực | Quá trình thiết lập kết nối đang diễn ra |
| Đã ngắt kết nối / đang thử lại | Đọc lỗi truyền tải, lỗi dọn dẹp, thời điểm thử lại tiếp theo và số lần thử |
| Heartbeat cũ | Khả năng kết nối hiện tại không rõ; một lần ping thành công trước đây không phản ánh sức khỏe hiện tại |
| Đang đuổi kịp | Quá trình gửi đang hoạt động, nhưng mục chờ lâu nhất đã cũ ít nhất 60 giây |
| Đang gửi, không rõ tuổi hàng đợi | Một nút cũ hơn có báo cáo xác nhận (acknowledgement) nhưng không thể chứng minh tuổi hàng đợi; hãy nâng cấp nút đó để xác minh độ trễ |
| Nhân bản bị chậm | Có các mục đang chờ và chưa có xác nhận nào đến trong vòng 60 giây |
| Nhân bản gặp lỗi | Kiểm tra lỗi đọc, tiếp nhận hoặc xác nhận được báo cáo; các mục trong hàng đợi vẫn đang chờ xử lý |
| Không rõ trạng thái nhân bản | Không có kết nối đã xác thực gần đây hoặc kết quả đọc nhân bản mới nào khả dụng |

Master thường kéo dữ liệu mỗi 15 giây. **Đã đồng bộ** (**In sync**) có nghĩa là hàng đợi đang trống. **Đang theo kịp** (**Keeping up**) đòi hỏi cả hai điều kiện: có xác nhận gần đây và mục chờ lâu nhất dưới 60 giây. Chỉ riêng một xác nhận mới không thể chứng minh điều này: một lượng tồn đọng lớn từ trước vẫn có thể đang trong quá trình đuổi kịp. Các nút cũ hơn không có bằng chứng về tuổi hàng đợi sẽ hiển thị **đang gửi, không rõ tuổi hàng đợi**, thay vì trạng thái đồng bộ màu xanh. Chi tiết chẩn đoán bao gồm `oldestPendingAgeMs`, `lastSyncAgeMs` cục bộ trên nút (để tránh lệch đồng hồ) và `deliveryRatePerSecond` tính trên cửa sổ trượt 60 giây, bao gồm cả thời gian nhàn rỗi. Chỉ những dòng mới được xác nhận mới được tính; các xác nhận trùng lặp không làm mới tiến độ. Lỗi đọc cơ sở dữ liệu được truyền lên là trạng thái không khả dụng, không bao giờ coi là hàng đợi trống. Trường `connected` cũ của slave đại diện cho kênh đẩy tùy chọn của nó và không phải là bằng chứng về quá trình nhân bản do master điều khiển. Một yêu cầu trạng thái thất bại được hiển thị là **không khả dụng** (**unavailable**), kèm theo lý do.

Bộ chuyển tiếp telemetry tùy chọn có quan sát tường minh riêng. Một controller sử dụng bộ tổng hợp cơ sở dữ liệu cục bộ sẽ báo cáo **cơ sở dữ liệu cục bộ** (**local database**) mà không yêu cầu truyền tải từ xa. Relay bị dừng, thiếu đích đến, lỗi truyền tải hoặc các mục bị đánh rơi vẫn hiển thị rõ ràng. Các worker báo cáo **không áp dụng** (**not applicable**) vì nhật ký và metrics của chúng sử dụng outbox nhân bản bền vững; hãy kiểm tra bằng chứng xác nhận của outbox ở trên. Đây là phản hồi tường minh từ nút, không bao giờ là suy luận từ lỗi thiếu dịch vụ. Các nút cũ hơn chưa có hợp đồng này, lỗi xác thực và lỗi đọc vẫn ở trạng thái **không khả dụng** (**unavailable**) kèm lý do, chứ không tạo giả bộ đếm không mất dữ liệu.

Các sự kiện ngắt kết nối của Netron và lỗi heartbeat sẽ kích hoạt kết nối lại với thời gian chờ tăng dần (backoff) từ 5 giây đến 2 phút. Quá trình dọn dẹp peer và đường hầm SSH chạy độc lập và có giới hạn thời gian tổng hợp là 5 giây, vì vậy một thao tác đóng bị kẹt không thể vô hiệu hóa việc thử lại. Kết nối thay thế sẽ thực hiện xác thực lại. `authenticated` chỉ chuyển thành true sau khi peer đó chấp nhận thông tin xác thực dịch vụ và sẽ được đặt lại khi ngắt kết nối. Phản hồi từ peer cũ không thể ghi đè trạng thái của kết nối mới hoặc xác nhận tác vụ mới. Các thao tác RPC không được phát lại một cách ngầm định; chỉ những thao tác lũy đẳng (idempotent) và được đánh dấu cho phép thử lại tường minh mới thực hiện thử lại.

`OmnitronNodes.getMeshStatus()` bao gồm `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` và `lastPullAt`. Các dấu thời gian này mô tả các lần quan sát, không phải cam kết trạng thái giữa các chu kỳ thăm dò. Console làm mới hộp thoại chẩn đoán đang mở mỗi 5 giây và tạm dừng các yêu cầu khi hộp thoại bị ẩn hoặc đang bận.

## Dịch vụ classic và công việc đã hoàn thành {#classic-services-and-completed-work}

Các ứng dụng được khởi chạy thông qua `script` khai báo `readiness` trong mục
ecosystem của chúng. Nếu không có khai báo này, chúng sẽ giữ trạng thái `degraded` kèm `readiness_not_configured`:
chỉ riêng trạng thái `online` không đồng nghĩa với việc đã sẵn sàng. Các ứng dụng bootstrap gốc sử dụng
`hooks.onHealthCheck`; các probe HTTP tùy chọn có thể bổ sung cho đánh giá đó.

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

Một probe HTTP yêu cầu mã trạng thái kỳ vọng (mặc định là 200), từ chối chuyển hướng
và tùy chọn khớp chính xác các trường JSON cấp cao nhất. Cơ chế này kiểm tra một
contract đã khai báo, chứ không kiểm tra toàn bộ các nghiệp vụ. Hãy dùng `/` không kèm `expect` cho frontend;
dùng các trường theo miền nghiệp vụ cho dịch vụ. Phản hồi bị giới hạn tối đa 64 KiB; dữ liệu chẩn đoán
không bao giờ chứa nội dung phản hồi hoặc chuỗi truy vấn (query string) của URL. Thông tin xác thực trong URL bị từ chối.

Đối với một worker chạy nền classic, hãy khai báo một probe `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Báo cáo **sau khi công việc thực sự hoàn thành**, không báo cáo theo bộ định thời độc lập với công việc đó:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Khi xảy ra lỗi, cần phát hành trạng thái `unhealthy` kèm tên các bước kiểm tra thất bại và gợi ý khắc phục.
Báo cáo `degraded` ban đầu có thể giải thích rằng chu kỳ đầu tiên vẫn đang chờ xử lý.
Hãy chờ hoàn tất mỗi thao tác ghi; hàm trợ giúp sẽ thay thế một cách nguyên tử tệp có quyền mode-0600. Đây là thao tác rỗng (no-op)
khi chạy bên ngoài supervisor nếu không có đường dẫn báo cáo nào được cấu hình. Không có heartbeat
khỏe mạnh tự động. Hãy đặt giới hạn độ mới (freshness limit) đủ để bao gồm thời gian xử lý thực tế cộng với khoảng thời gian
nhàn rỗi bình thường; báo cáo bị thiếu, quá hạn, sai định dạng hoặc có dấu thời gian trong tương lai đều khiến trạng thái sẵn sàng thất bại.

Omnitron truyền `OMNITRON_HEALTH_FILE` (được phân giải theo `cwd` của ứng dụng)
và một `OMNITRON_RUN_ID` mới cho mỗi lần khởi chạy classic. Các wrapper phải kế thừa những biến
này. Báo cáo từ một lần khởi chạy trước đó sẽ bị từ chối. Các ngôn ngữ khác có thể
phát hành một cách nguyên tử cùng contract JSON UTF-8 này:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` là thời gian Unix tính bằng mili-giây tại thời điểm hoàn thành; hãy sử dụng thời gian thực tế,
không dùng giá trị ví dụ này. Báo cáo chấp nhận 1–32 bước kiểm tra có tên và dung lượng tối đa 64 KiB. Symlink
và các tệp đặc biệt bị từ chối. Lỗi tổng thể không thể bị che giấu bởi các bước kiểm tra đạt. Các bootstrap worker sử dụng health hook của Titan thay cho tệp heartbeat.

Các phép đo được thực hiện theo nhu cầu bởi các thành phần đọc trạng thái sức khỏe. Các lượt đọc đồng thời dùng chung một
probe; kết quả được lưu đệm trong `intervalMs` (mặc định 5 giây). Thay đổi
cấu hình hoặc lần khởi chạy mới sẽ làm mất hiệu lực bộ đệm đó. Các chuyển đổi trạng thái tạo ra
sự kiện nhật ký daemon `application.readiness.changed`. Lệnh CLI `health`, các probe
`health-check` đã khai báo và Console đều sử dụng cùng các phép đo này. Sau khi thêm
khai báo heartbeat, hãy khởi động lại worker tương ứng để nhận các biến kênh.

### Bản phát hành bất biến {#immutable-releases}

Người vận hành có thể thêm kiểm tra sẵn sàng qua HTTP mà không cần chỉnh sửa bản phát hành đã cài đặt. Trong tệp
`~/.omnitron/config.json` của node, `applicationReadiness` ánh xạ chính xác tên ứng dụng
đầy đủ tới cùng contract probe đó. Ví dụ:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Hãy gộp trường này vào cấu hình daemon hiện có; không thay thế các thiết lập khác.
Một lần khởi động lại daemon có kiểm soát sẽ kích hoạt cấu hình này. Ký tự đại diện (wildcard) và việc chèn
heartbeat bị từ chối. Đây là phương án dự phòng khi ứng dụng không có khai báo
sẵn sàng; khai báo thuộc về ứng dụng luôn được ưu tiên. Trạng thái sức khỏe miền nghiệp vụ gốc
luôn được bảo toàn. Một bản phát hành ứng dụng mới nên tự khai báo contract của riêng mình,
cho phép gỡ bỏ phương án dự phòng này của người vận hành trong quá trình triển khai thông thường.

## Trạng thái container và ý định của stack {#container-state-and-stack-intent}

Chỉ báo Docker đọc dữ liệu từ Docker và sổ đăng ký stack cục bộ. Các container của một
stack cục bộ đang bật hoặc đang chạy là bắt buộc: container bị thiếu hoặc đã dừng sẽ làm thất bại
kiểm tra sức khỏe. Các healthcheck ở trạng thái unhealthy/starting vẫn được hiển thị. Một container đã dừng sạch sẽ
của một stack cục bộ đã biết là bị tắt sẽ được báo cáo là không hoạt động có chủ đích;
healthcheck thất bại cũ của nó không bị coi là lỗi hiện tại. Cơ chế này không bao giờ
khởi động, xóa hoặc tạo lại container. Một container đã dừng bị bỏ sót khỏi **danh mục reconciler hiện tại** của stack đang hoạt động
sẽ được báo cáo là đã ngừng sử dụng (retired). Chỉ riêng tên stack trùng khớp không thể chứng minh container đã ngừng sử dụng. Một container đã ngừng sử dụng nhưng vẫn đang chạy
vẫn là một cảnh báo, và các container bắt buộc bị thiếu vẫn gây lỗi.

Quyền sở hữu không xác định là một cảnh báo, không phải bằng chứng cho thấy container là không cần thiết.
Cấu hình chưa tải, các stack chưa đăng ký và các lượt đọc trạng thái mong muốn bị lỗi vẫn được giữ
rõ ràng. Hãy kiểm tra cấu hình dự án, quá trình khởi động stack và nhật ký container trước khi
thay đổi ý định (intent). Việc Docker không khả dụng làm chỉ báo thất bại ngay cả khi trạng thái reconciler được lưu đệm
khẳng định đã sẵn sàng. Tất cả các lý do thất bại đồng thời đều được giữ lại.

## Trạng thái sẵn sàng của miền nghiệp vụ {#domain-readiness}

Trạng thái tiến trình và trạng thái sẵn sàng trả lời các câu hỏi khác nhau. `online` nghĩa là
tiến trình được giám sát đang chạy. Một worker có vòng lặp sự kiện hoạt động bình thường vẫn có thể
không ghi nhận được dữ liệu hoặc không hoàn thành được nghiệp vụ của mình.

Triển khai `hooks.onHealthCheck(app)` trong bootstrap và trả về contract công khai
`AppHealthAnswer`:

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

Hãy nêu tên thành phần phụ thuộc hoặc luồng (stream) bị lỗi. Bao gồm mã lỗi ổn định, điều kiện
quan sát được, tác động lên dịch vụ và bước kiểm tra hữu ích tiếp theo. Trả về các thông tin này trong
`checks[].message`; một đối tượng `details` riêng tư không được chuyển tiếp dưới dạng các bước kiểm tra chẩn đoán. Daemon sẽ thêm tiền tố tên ứng dụng/tiến trình và chuyển tiếp cùng những
thông điệp này tới `omnitron health <app>` và giao diện sức khỏe ứng dụng của Console.

- Kiểm tra công việc thành công và độ mới của dữ liệu, không chỉ riêng khả năng kết nối. Redis có thể trả lời
  `PING` trong khi vẫn từ chối thao tác ghi với lỗi OOM; một collector có thể nhận sự kiện mà không
  ghi nhận bất kỳ sự kiện nào trong số đó.
- Theo dõi đầy đủ mọi luồng bắt buộc. Kết quả bị thiếu, chu kỳ quá hạn và câu trả lời không đọc được
  không được phép trở thành khỏe mạnh thông qua một danh sách rỗng hoặc trạng thái mặc định.
- Bảo toàn phán quyết thất bại của worker khi chuyển đổi một định dạng sức khỏe cũ hơn. Không
  nâng hạng trạng thái đó chỉ vì bộ chuyển đổi không thể xác định nguyên nhân.
- Ghi nhật ký các chuyển đổi thất bại và phục hồi bằng logger có cấu trúc của Titan. Bao gồm
  định danh tài nguyên và bằng chứng, lược bỏ các lượt thăm dò khỏe mạnh không thay đổi, đồng thời tránh
  bí mật (secrets) và payload yêu cầu thô.
- Chỉ khôi phục trạng thái khỏe mạnh sau khi công việc bắt buộc thành công. Việc kết nối lại một nguồn
  có thể để lại một cửa sổ dữ liệu chưa hoàn chỉnh trong vài phút; hãy giữ lại lời giải thích đó
  cho đến khi cửa sổ dữ liệu có thể sử dụng được. Không xóa bằng chứng lỗi hoặc tự tạo ra dữ liệu bị thiếu.

Đối với các thử nghiệm đã đăng ký, hãy đặt các bộ chuyển đổi chẩn đoán bên ngoài các artifact bất biến của
worker. Xác minh các artifact đã ghim trước và sau khi kích hoạt, và chỉ khởi động lại
worker bị ảnh hưởng. Quá trình phục hồi vận hành không được âm thầm tạo ra một bản triển khai
mới dưới một định danh thử nghiệm hiện có.

## Giám sát bảo trì bằng cùng một contract sức khỏe {#supervise-maintenance-with-the-same-health-contract}

Hãy khai báo tác vụ bảo trì hạ tầng như một ứng dụng ecosystem khi nó cần một
vòng đời độc lập. Sử dụng Titan Scheduler cho chu kỳ thực thi, ngăn chồng chéo và
tắt máy an toàn. Trả về các bước kiểm tra có tên thông qua `onHealthCheck`, để CLI và Console
báo cáo cùng một chính sách, lần thử hoàn thành gần nhất, dung lượng thành phần phụ thuộc và hành động
khắc phục. Chỉ riêng một nhịp (tick) của scheduler không phải là bằng chứng cho thấy thao tác đã thành công.

Đối với một pipeline luồng bền vững (durable stream pipeline), một chính sách dọn dẹp an toàn cần cả ngưỡng thời gian
và xác nhận (acknowledgement) từ mọi nhóm consumer. Kiểm tra vị trí nhóm và các mục đang chờ xử lý
một cách nguyên tử cùng với thao tác xóa; một ngưỡng được tính bởi lần quan sát trước
có thể đã lỗi thời. Từ chối dọn dẹp khi thiếu consumer nhật ký (journal consumer) bắt buộc.
Giới hạn khối lượng công việc mỗi chu kỳ và thử lại bằng cách tính toán lại ngưỡng sau khi bị mất
phản hồi. Mặc định một thành phần bảo trì tái sử dụng ở chế độ quan sát; biến việc xóa chủ động
thành một chính sách triển khai tường minh.

Khả năng phục hồi dung lượng phải luôn khả thi ngay cả khi các thao tác ghi bình thường bị từ chối. Ví
dụ, việc cắt tỉa luồng nội tuyến gắn với `XADD` không thể giải phóng bộ nhớ khi Redis
từ chối toàn bộ lệnh ghi với lỗi OOM. Hãy kiểm thử tác vụ dọn dẹp độc lập dưới chính lỗi thực tế
đó, cũng như với các mục đang chờ xử lý, lượng tồn đọng chưa đọc, nhiều consumer và tình huống
tạo consumer giữa lúc quan sát và lúc thực thi. Một chỉ báo dung lượng phải
đọc ngân sách ghi (write budget) và giữ nguyên lỗi cho đến khi công việc hữu ích hoạt động trở lại.

Ghi nhật ký các chuyển đổi trạng thái và tóm tắt công việc có giới hạn, không ghi mọi lượt thăm dò thành công.
Hiển thị chế độ chỉ quan sát và tác vụ dọn dẹp bị chặn dưới dạng trạng thái sẵn sàng suy giảm (degraded), kèm theo
lý do dữ liệu được giữ lại. Giữ phần bảo trì tách biệt khỏi các artifact ứng dụng
bất biến khi việc thay đổi chính sách vận hành không được phép làm thay đổi bản triển khai đã đăng ký của một
thử nghiệm. Cũng cần ghi tài liệu về giới hạn lưu giữ của chính producer;
một cơ chế bảo vệ bảo trì không thể cam kết đảm bảo mạnh hơn toàn bộ pipeline.

## Một contract độc lập với tầng vận chuyển {#one-transport-independent-contract}

Nhập từ `@omnitron-dev/omnitron/diagnostics`, hoặc từ
`@omnitron-dev/titan/diagnostics` trong một ứng dụng Titan độc lập.

- `DiagnosticFinding`: `id` ổn định, mức độ nghiêm trọng, tiêu đề, bằng chứng và biện pháp khắc phục tùy chọn.
- `DiagnosticEvent`: một finding cộng với `eventId`, dấu thời gian, nguồn, trạng thái raised/resolved,
  và các định danh tương quan/tài nguyên tùy chọn.
- `DiagnosticSink.deliver(event)`: trả về biên nhận đã xếp hàng/trùng lặp hoặc từ chối.
- `describeError`: định dạng nguyên nhân lồng nhau có giới hạn và an toàn với chu trình, bao gồm
  `AggregateError` và mã trình điều khiển cơ sở dữ liệu. `describeError(error, 0, sensitiveValues)`
  cũng che giấu các giá trị thông tin xác thực được cung cấp trước khi cắt ngắn thông điệp hoặc nguyên nhân lồng nhau;
  hãy sử dụng hàm này khi lỗi của tiến trình con có thể chứa thông tin xác thực dưới dạng đối số vị trí.
- `sanitizeDiagnostic`: xác thực contract, lọc trường theo danh sách cho phép (allowlist), che giấu các dạng
  thông tin xác thực phổ biến và giới hạn độ dài văn bản/bằng chứng trước khi chuyển phát.

Chỉ gửi các sự kiện thực tế về vận hành. Việc che giấu thông tin xác thực là một lớp phòng vệ, không phải sự cho phép
để đưa vào nội dung yêu cầu, dữ liệu cá nhân, giá trị SQL trực tiếp hoặc metadata tùy tiện.
Stack thô, header và đối tượng payload không được adapter chuyển tiếp.

## Bộ chuyển đổi thông báo Titan tùy chọn {#optional-titan-notification-adapter}

Các tích hợp riêng cho từng ứng dụng nhắn tin được tách biệt có chủ đích. Cầu nối phổ quát
sử dụng một tầng vận chuyển `titan-notifications` đã cấu hình, hàng đợi, chính sách thử lại và
DLQ của nó. Nó không tạo ra engine chuyển phát cạnh tranh nào và không gửi gì cho đến khi được nối dây
và gọi một cách tường minh.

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

Đăng ký một consumer trước khi phát hành. Các thông điệp sử dụng kiểu
`operational.diagnostic` và metadata `schemaVersion: 1`. Kênh mặc định là
`diagnostics.operational`; các sự kiện mức critical/error yêu cầu mức ưu tiên urgent/high.
Việc khử trùng lặp sử dụng định danh sự kiện và trạng thái chuyển đổi với cửa sổ tầng vận chuyển
24 giờ. Hãy tái sử dụng cùng một định danh qua các lần thử lại. Việc chuyển phát ngoài cửa sổ đó có thể
bị trùng lặp, và bên nhận phải duy trì tính lũy đẳng (idempotent). Biên nhận đã xếp hàng chỉ xác nhận
với broker. Việc xác nhận của consumer, các lần thử lại và xử lý DLQ quyết định các lần chuyển phát tiếp theo;
không có cam kết exactly-once đầu-cuối nào được đưa ra.

`DiagnosticDeliveryError` có nghĩa là không có consumer hoặc lần phát hành chưa được xác nhận. Một
luồng bị lỗi sẽ từ chối toàn bộ fan-out, ngay cả khi các luồng khác đã chấp nhận nó.
Hãy thử lại với cùng định danh sự kiện: các luồng đã xác nhận sẽ khử trùng lặp lần thử lại,
trong khi các luồng bị lỗi có thể chấp nhận nó. Lỗi Redis và các xác nhận không hợp lệ
không bao giờ được tính là bản trùng lặp. Nguyên nhân ở tầng vận chuyển được giữ lại kèm che giấu thông tin
xác thực, bao gồm cả trường hợp một error observer gặp lỗi song song với quá trình phát hành. Điều này cho phép
một producer bền vững hiện có giữ lại bản ghi đang chờ xử lý cho đến khi tất cả các luồng khớp
đều xác nhận sự kiện.

Các khóa khử trùng lặp tường minh bảo toàn dấu câu thông qua mã hóa phần trăm (percent encoding).
Khi nâng cấp, các khóa trước đây từng bị thay đổi bằng phép thế dấu gạch dưới sẽ bắt đầu một cửa sổ
khử trùng lặp mới của broker. Tính lũy đẳng của consumer phải bao phủ các lần thử lại vượt qua ranh giới
triển khai đó.

## Kết nối hộp thư đi cảnh báo Omnitron hiện có {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` chuyển đổi payload của
`monitoring.alertSink` sang contract dùng chung. Hãy gọi hàm này từ phương thức được phơi bày
đã cấu hình làm alert sink của bạn. Hàm bảo toàn các định danh ổn định qua các lần thử lại và
tạo ra các định danh sự kiện riêng biệt cho trạng thái firing/resolved.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Hộp thư đi cảnh báo hiện chuyển phát các chuyển đổi cảnh báo nghiêm trọng (critical) tới các sink
đã cấu hình. Bộ chuyển đổi này không tự động chuyển tiếp toàn bộ dòng nhật ký hoặc các phát hiện
khi chạy (runtime findings). Dấu thời gian của nó ghi nhận thời điểm tiếp nhận tại bộ chuyển đổi; định danh cảnh báo
gốc vẫn sẵn có để đối chiếu tương quan. Định tuyến qua ứng dụng nhắn tin, thông tin xác thực,
chính sách người nhận và leo thang cảnh báo là trách nhiệm riêng của consumer cần được bổ sung độc lập.

## Danh sách kiểm tra chèn lỗi {#failure-injection-checklist}

Kiểm thử trường hợp bị từ chối truy cập, cơ sở dữ liệu không thể kết nối, lỗi khôi phục (rollback), thiếu consumer cảnh báo, trình xử lý sự kiện bị từ chối và khả năng phục hồi sau mỗi lỗi tạm thời. Kiểm tra nguyên nhân gốc, trạng thái sức khỏe và mã thoát, sau đó xác minh rằng các lần thử lại không lặp lại những tác động đã được commit. Tài liệu [Các đảm bảo di trú](migrations.md) mô tả ranh giới giao dịch và checksum được tất cả các lớp của framework sử dụng.


## Cạn kiệt lưu trữ và quyền sở hữu thực thi {#storage-exhaustion-and-execution-ownership}

Thao tác ghi trạng thái nền bị lỗi sẽ được ghi nhận ngay lập tức và lưu giữ bởi tiến trình sở hữu thường trú (resident owner). Lỗi này không trở thành một unhandled promise rejection. Các snapshot của owner báo cáo số lượt ghi đang chờ, số lượt ghi thất bại và lỗi lưu trữ hiện tại; `execution.state-persistence` cung cấp thông tin tương tự trong trạng thái sức khỏe của CLI và Console. Một lần chụp snapshot **toàn phần** hoặc xóa trạng thái thành công sau đó có thể khôi phục độ bền vững của trạng thái hiện tại. Cho đến lúc đó, thao tác đẩy trạng thái (state flush) của owner sẽ từ chối và không thể chứng nhận tắt máy sạch.

Chỉ báo sức khỏe `log-sinks` báo cáo lỗi ở các đích ghi của backend và các khoảng trống byte. `execution.log-sinks` báo cáo bằng chứng tương đương của tiến trình sở hữu thường trú. Các nhật ký (journal) khỏe mạnh vẫn tiếp tục nhận bản ghi khi một đích khác bị đầy. Các lượt ghi thành công sau đó không xóa bỏ những byte chưa được xác nhận hoặc bị rớt trước đó, và thông báo lỗi của transport tùy chỉnh bị loại trừ khỏi phản hồi sức khỏe. Hãy kiểm tra dung lượng của đích ghi (sink) và các journal được giữ lại trước khi đưa ra khẳng định về tính đầy đủ của dữ liệu lịch sử.

Chỉ riêng mã thoát bằng 0 của backend không đủ để chứng minh nền tảng đã tắt có chủ đích. Khi owner không còn chạy, tiến trình giám sát (supervisor) yêu cầu một biên nhận `clean:true` khớp với PID của owner đã quan sát và lần khởi động máy chủ hiện tại trước khi thoát ở trạng thái đã dừng. Biên nhận bẩn, bị thiếu hoặc đã cũ sẽ giữ guardian ở trạng thái bị chặn kèm lý do đối soát; nó không bao giờ khởi chạy một owner khác đè lên các tiến trình ứng dụng còn đang tồn tại. Nếu tệp trạng thái của chính supervisor không thể ghi được, trạng thái nội bộ của nó sẽ lưu giữ lỗi lưu trữ đó trong bộ nhớ.
