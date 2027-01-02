---
id: "vi/omnitron/diagnostics"
slug: "/vi/docs/omnitron/diagnostics"
title: "Chẩn đoán vận hành"
description: "Diễn giải kết quả chẩn đoán, truy vết bằng chứng và xác minh quá trình phục hồi trong CLI hoặc Console."
locale: "vi"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3512aef3388b9cb2"
---

# Chẩn đoán vận hành {#operational-diagnostics}

Một kết quả chẩn đoán phải nêu rõ điều gì đã lỗi, điều gì đã được quan sát thấy và điều gì có thể khôi phục dịch vụ. Omnitron sử dụng cùng một hợp đồng kết quả chẩn đoán (finding contract) trong các lệnh, trạng thái sức khỏe runtime và các bộ điều hợp thông báo. Việc ghi nhận lỗi không đồng nghĩa với phục hồi, và việc broker chấp nhận thông điệp không đồng nghĩa với việc một người đã nhận được thông báo.

`doctor` kiểm tra toàn bộ lược đồ cơ sở dữ liệu nội bộ, bao gồm bảng `metrics_samples` của Titan. Bước kiểm tra kiểu (typecheck) thông thường xác minh rằng danh sách bảng bắt buộc bao phủ cả các bảng kế thừa từ module cũng như các bảng riêng của Omnitron. Một bảng metrics bị thiếu là một phát hiện lỗi cơ sở dữ liệu, chứ không phải một biểu đồ trống ở trạng thái khỏe mạnh.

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

`doctor --volumes-only` kiểm tra các volume được mount trên máy chủ theo yêu cầu (nhóm theo socket fingerprint, thiết bị và ID hệ thống tệp, gắn cờ `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` và `infra.health-probe`), `--compare-volumes <file>` so sánh sự khác biệt với một bản chụp volume đã lưu (`infra.volume-comparison`), và `--storage-job <file>` (loại trừ lẫn nhau với `--compare-volumes`) kiểm tra một tệp JSON `StorageJobPolicy` cục bộ dựa trên một lần đọc `OmnitronInfra.observeStorage()` mà không giữ chỗ dung lượng hoặc xác minh việc ghi (`data.jobCoverage`, `writeVerified: false`, báo phát hiện `infra.storage-job` khi phạm vi bao phủ chưa đầy đủ; `data.complete` tiếp tục chỉ phản ánh các kiểm tra tích hợp sẵn).

Phần chẩn đoán node trong Console hiển thị các chỉ báo sức khỏe giống như CLI. Chỉ báo `runtime-diagnostics` lưu giữ các lỗi runtime chưa được xử lý dứt điểm. Mở rộng mục **Evidence and recovery** để xem nguyên nhân, số lần xuất hiện và các bước tiếp theo; liên kết nhật ký vẫn giữ nguyên node đang chọn. Việc chuyển đổi node sẽ xóa ngay các kết quả đọc của node trước đó. Hộp thoại hiển thị trạng thái đang tải cho đến khi node được chọn phản hồi, và một yêu cầu cũ hơn không thể ghi đè lên một lần kiểm tra mới hơn.

| Ranh giới lỗi | Bằng chứng và phản hồi |
| --- | --- |
| Tiến trình ứng dụng | Titan phân loại lỗi vận hành và kiểm soát việc tắt; Omnitron giám sát trạng thái tiến trình và thu thập nhật ký |
| Tiến trình daemon | Các rejection chưa được xử lý, ngoại lệ chưa được bắt và lỗi khởi động tạo ra chẩn đoán có cấu trúc và đã được ẩn dữ liệu nhạy cảm |
| Tác vụ theo lịch | Dọn dẹp phiên, metrics, đánh giá cảnh báo, fleet heartbeat, xoay vòng nhật ký và nhân bản giữ lại trạng thái lỗi cho đến khi có một lần chạy thành công |
| Phụ thuộc khởi động | Migration thất bại, thiếu đăng ký bộ lập lịch, telemetry, trace và bầu chọn leader vẫn hiển thị trong trạng thái sức khỏe |
| Cơ sở dữ liệu | Từ chối truy vấn, nguyên nhân lồng nhau, mã driver, lỗi transaction/rollback và tính toàn vẹn migration vẫn phân biệt được rõ ràng |
| Bộ quan sát sự kiện | Các lỗi bất đồng bộ thông thường và wildcard được chuyển tới bên gọi; lỗi bộ quan sát vòng đời thông báo làm suy giảm trạng thái sức khỏe mà không gửi lại các thông điệp đã giao |
| Gửi cảnh báo | Outbox cảnh báo hiện có giữ lại các chuyển đổi trạng thái đang chờ xử lý và ghi nhận lỗi gửi, bao gồm cả trường hợp thiếu consumer |
| Kênh truyền thông báo | Bộ điều hợp chẩn đoán phân biệt được các trạng thái đã xếp hàng, trùng lặp, consumer không khả dụng và xuất bản thất bại |

Trạng thái sức khỏe runtime là một hình chiếu có giới hạn của tiến trình daemon này, không phải một kho lưu trữ sự kiện bền vững thứ hai. Nó lưu giữ tối đa 100 mã chẩn đoán đang hoạt động và đếm số lần lặp lại. Nhật ký của daemon mới là bản ghi bền vững. Các bản ghi bị loại bỏ được báo cáo là mất phạm vi hình chiếu; việc khởi động lại chỉ xóa trạng thái cục bộ của tiến trình chứ không xóa nhật ký. Các lỗi chưa được xử lý sẽ không tự động được tuyên bố là đã phục hồi. Các tác vụ định kỳ chỉ xóa phát hiện lỗi của chính chúng sau lần thực thi thành công tiếp theo.

Ranh giới stderr khẩn cấp sử dụng các lệnh ghi đồng bộ gốc (native synchronous writes). Một ổ đĩa đầy, pipe đã đóng hoặc descriptor không thể ghi sẽ không thể phát sinh lỗi stream chưa được xử lý và làm kết thúc tiến trình sở hữu trong khi nó đang báo cáo một lỗi khác. Các lần ghi thất bại vẫn giữ lại số lần đếm, lỗi gần nhất và dấu thời gian trong trạng thái sức khỏe `runtime-diagnostics`, ngay cả sau khi phát hiện lỗi ban đầu đã được giải quyết. Những bản ghi này nằm trong bộ nhớ có giới hạn; khi bộ nhớ lưu trữ không khả dụng, chúng không được ghi lại một cách bền vững. Lần thử xuất dữ liệu thành công tiếp theo sẽ xóa lỗi đầu ra hiện tại, trong khi số lần thất bại vẫn được giữ nguyên. Trạng thái sức khỏe của Titan logger sink và nhật ký log bền vững báo cáo các lỗi bất đồng bộ và xác nhận commit của riêng chúng; việc chấp nhận một lời gọi ghi log không chứng minh được tính bền vững.

Bộ giám sát tiến trình quan sát các ngoại lệ mà không thay thế chính sách tắt của Titan. Một ngoại lệ nghiêm trọng không trở nên an toàn chỉ bằng việc ghi log lại nó. Một trạng thái khỏe mạnh cũng không chứng minh được tính đúng đắn của ứng dụng: hãy đăng ký các kiểm tra sức khỏe theo miền nghiệp vụ và giám sát phạm vi bao phủ của chúng. Các daemon cũ hơn không có chỉ báo runtime sẽ xuất hiện dưới dạng phạm vi chưa được kiểm tra trong `doctor`.

## Máy chủ đang chạy có ổ đĩa bị lỗi {#host-storage-health}

*Có sẵn từ Omnitron 0.4.15.*

Một máy chủ vẫn có thể tiếp tục trả lời các yêu cầu sau khi mất một bên của mảng mirror hai ổ đĩa. Ổ đĩa còn lại vẫn phục vụ việc đọc và ghi, nhưng một lỗi khác có thể làm cả mảng ngừng hoạt động. Biểu đồ dung lượng trống hoặc một kiểm tra sức khỏe ứng dụng thành công không thể cho bạn biết còn lại bao nhiêu bản sao dữ liệu.

Mỗi daemon Linux đọc danh mục lưu trữ kernel của chính nó theo chu kỳ giám sát. Quy tắc tích hợp sẵn **Linux storage degraded** sẽ mở một cảnh báo nghiêm trọng ngay khi có lỗi được xác nhận đầu tiên. Đối với mảng mirror RAID1, ba quan sát sau có thể xuất hiện trong cùng một sự cố.

| Quan sát từ kernel | Diễn giải cho người vận hành |
| --- | --- |
| `md0` báo cáo `degraded=1` và một trong hai thành viên đang đồng bộ | Mảng mirror đã mất tính dự phòng. |
| `nvme1` báo cáo `state=dead` | Linux không thể sử dụng bộ điều khiển đó nữa. |
| `nvme1n1` báo cáo `sectors=0` | Namespace hiện không cung cấp dung lượng khả dụng nào. |

Mở **Alerts** để xác định node báo cáo sự cố. Với quyền đọc hệ thống, **Inspect storage** sẽ đưa bạn trực tiếp đến tab **Storage** của máy chủ đó. Sử dụng `omnitron --json system --node <node-id>` để lấy cùng dữ liệu đó qua mesh đã xác thực. Một lỗi kernel xác định các thiết bị bị ảnh hưởng. Kỹ thuật viên phần cứng có thể sử dụng các quan sát đó để phân biệt ổ đĩa hỏng với các sự cố liên quan đến khe cắm, bộ điều khiển hoặc nguồn điện.

Các mẫu lặp lại sẽ cập nhật cùng một sự cố. Một node bị ngắt kết nối, một thiết bị không thể đọc được hoặc một mảng mirror vẫn đang được dựng lại không thể xác nhận đã phục hồi. Một khi daemon quan sát thấy sự khôi phục của các thiết bị bị ảnh hưởng hoặc các mảng mirror liên quan của chúng, nó sẽ ghi nhận một chuyển đổi trạng thái đã được giải quyết. Daemon khởi phát sẽ gửi các chuyển đổi nghiêm trọng thông qua alert sink đã cấu hình của nó. Controller sẽ hiển thị sự cố khi node đồng bộ hóa. Hãy cập nhật controller trước, sau đó mới đến các node được giám sát. Các daemon cũ hơn có thể báo cáo dung lượng trống mà không báo cáo sức khỏe phần cứng.

## Tiến trình, trạng thái sức khỏe và điều kiện tiên quyết để khởi chạy {#process-health-and-start-prerequisites}

`stack list`, `stack status` và Console hiển thị vòng đời tiến trình tách biệt với trạng thái sức khỏe ứng dụng. **Running** có nghĩa là các tiến trình dự kiến đã được quan sát thấy đang trực tuyến; điều đó không chứng minh các kiểm tra miền nghiệp vụ của chúng đã vượt qua. **Healthy**, **Health warning**, **Unhealthy** và **Health unknown** mô tả các kiểm tra đó. Một ứng dụng bị dừng có chủ đích có trạng thái sức khỏe là **Not running**, thay vì một lỗi thăm dò tự tạo ra.

Chi tiết stack vẫn giữ nguyên thông tin ứng dụng, node vật lý và các kiểm tra bị lỗi hoặc có cảnh báo. Một replica khỏe mạnh không thể che giấu một replica chưa được quan sát trên một node khác. Các phép đo bị thiếu và các lần đọc owner/node thất bại vẫn ở trạng thái không xác định. Các trình đọc stack cục bộ đồng thời dùng chung một lần quan sát từ owner, và một tiến trình bị thay thế trong quá trình đọc đó không thể kế thừa trạng thái sức khỏe của tiến trình trước đó. CLI và Console sử dụng cùng một kết quả đọc thông qua `stackHealthReading` và `healthLabel` từ `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites** (`stack diagnose`) là một bước kiểm tra trước chỉ đọc riêng biệt: nó giải thích những gì việc khởi chạy sẽ yêu cầu hoặc thay đổi. Nó không khởi chạy ứng dụng và không thể xác lập trạng thái sức khỏe của một lần khởi chạy trong tương lai.

## Quyền sở hữu hạ tầng của stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` và phần chẩn đoán stack của Console kiểm tra thẩm quyền cấp phát trước khi kiểm tra các dịch vụ được suy luận. Đối với quyền sở hữu hạ tầng `controller` và `external`, **Infrastructure ownership** giải thích ai sở hữu việc cấp phát/migration và **Application connections** vẫn giữ trạng thái **unknown** cho đến khi khả năng kết nối tới endpoint, thông tin xác thực và lược đồ thực sự được kiểm tra. Node không tạo ra cơ sở dữ liệu hoặc container thay thế để làm cho kết quả đọc đó chuyển sang màu xanh. Các khai báo hạ tầng xung đột hoặc thiếu liên kết nguồn controller sẽ chặn quá trình chẩn đoán kèm theo một lý do về cấu hình. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership).

## Kết nối RPC và sao chép dữ liệu {#rpc-connection-and-replication}

Chạy `omnitron node check <id>` hoặc mở **Nodes → Diagnostics**. Cả hai đều sử dụng cùng một dữ liệu đọc kết nối. Một ứng dụng đang chạy, một máy có thể truy cập qua SSH và một phiên RPC đã xác thực đang hoạt động là những quan sát tách biệt nhau.

Các chế độ xem stack và release báo cáo **Inventory observed** hoặc **Inventory unavailable**. Trạng thái sau có nghĩa là controller không thể đọc được quyền sở hữu ứng dụng; điều này không chứng minh rằng host hoặc kênh truyền tải đang ngoại tuyến. Cấu trúc liên kết (topology) giữ nút đó ở trạng thái **unknown**, và `stack status` báo cáo danh mục của nút đó là **unobserved**. Hãy dùng công cụ chẩn đoán nút để phân biệt lỗi kết nối với trường hợp chủ sở hữu tiến trình không khả dụng; quá trình sao chép vẫn có thể hoạt động trong khi danh mục ứng dụng không khả dụng.

| Quan sát | Ý nghĩa và bước tiếp theo |
| --- | --- |
| Kết nối trực tiếp / qua SSH | Có RPC heartbeat gần đây và thông tin xác thực dịch vụ đã được xác minh; kiểm tra quá trình sao chép riêng |
| Đang mở / đang xác thực | Quá trình thiết lập kết nối đang diễn ra |
| Mất kết nối / đang thử lại | Đọc lỗi truyền tải, lỗi dọn dẹp, thời điểm thử lại tiếp theo và số lần thử |
| Heartbeat đã cũ | Chưa rõ khả năng kết nối hiện tại; một lần ping thành công trước đó không phản ánh trạng thái hiện tại |
| Đang bắt kịp | Quá trình truyền vẫn đang hoạt động, nhưng mục đang chờ cũ nhất đã tồn tại ít nhất 60 giây |
| Truyền đang hoạt động, không có tuổi hàng đợi | Một nút phiên bản cũ hơn có báo cáo xác nhận nhưng không thể chứng minh tuổi hàng đợi; hãy nâng cấp nút đó để xác minh độ trễ |
| Sao chép bị trễ | Có các mục đang chờ và không có xác nhận nào được gửi về trong 60 giây |
| Sao chép thất bại | Kiểm tra lỗi đọc, tiếp nhận hoặc xác nhận được báo cáo; các mục trong hàng đợi vẫn đang chờ xử lý |
| Trạng thái sao chép không xác định | Không có kết nối đã xác thực gần đây hoặc dữ liệu đọc sao chép mới nào khả dụng |

Master thường thực hiện kéo dữ liệu (pull) mỗi 15 giây. **In sync** nghĩa là hàng đợi trống. **Keeping up** đòi hỏi cả hai điều kiện: có xác nhận gần đây và mục đang chờ cũ nhất dưới 60 giây. Chỉ riêng một xác nhận mới không thể chứng minh điều này: một lượng tồn đọng lớn từ trước vẫn có thể đang trong quá trình bắt kịp. Các nút cũ hơn không có bằng chứng về tuổi hàng đợi sẽ hiển thị **delivery active, queue age unavailable** thay vì trạng thái đồng bộ màu xanh. Chi tiết chẩn đoán bao gồm `oldestPendingAgeMs`, `lastSyncAgeMs` cục bộ của nút (để tránh lệch đồng hồ hệ thống) và `deliveryRatePerSecond` tính trên cửa sổ trượt 60 giây, bao gồm cả thời gian nhàn rỗi. Chỉ những bản ghi mới được xác nhận mới được tính; các xác nhận trùng lặp không làm mới tiến độ. Lỗi đọc cơ sở dữ liệu được truyền lên dưới dạng không khả dụng, không bao giờ báo là hàng đợi trống. Trường `connected` cũ của slave đại diện cho kênh đẩy tùy chọn của nó và không phải là bằng chứng về quá trình sao chép do master điều phối. Một yêu cầu trạng thái thất bại sẽ hiển thị là **unavailable** kèm theo lý do.

Telemetry relay tùy chọn có quan sát tường minh riêng, được CLI và Console diễn giải giống hệt nhau thông qua `relayReading(data)` từ `@omnitron-dev/omnitron/relay-reading`. Một controller sử dụng bộ tổng hợp cơ sở dữ liệu cục bộ sẽ báo cáo **local database** mà không yêu cầu kênh truyền tải từ xa. Relay bị dừng, thiếu đích đến, lỗi truyền tải hoặc các mục bị rớt vẫn hiển thị rõ ràng. Các worker báo cáo **not applicable** vì log và metric của chúng sử dụng outbox sao chép bền vững; hãy kiểm tra bằng chứng xác nhận của outbox ở phần trên. Đây là phản hồi tường minh từ nút, không bao giờ là suy đoán từ việc thiếu lỗi dịch vụ. Các nút cũ hơn không có hợp đồng này, lỗi xác thực và lỗi đọc vẫn ở trạng thái **unavailable** kèm lý do, không tạo ra các bộ đếm giả rằng không mất dữ liệu.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Các sự kiện ngắt kết nối của Netron và lỗi heartbeat sẽ kích hoạt kết nối lại với cơ chế backoff từ 5 giây đến 2 phút. Quá trình dọn dẹp peer và SSH tunnel chạy độc lập và có thời hạn kết hợp là năm giây, nhờ đó một thao tác đóng bị kẹt không thể vô hiệu hóa việc thử lại. Kết nối thay thế sẽ thực hiện xác thực lại. `authenticated` chỉ trở thành true sau khi peer đó chấp nhận thông tin xác thực dịch vụ, và được đặt lại khi ngắt kết nối. Phản hồi từ peer cũ không thể ghi đè trạng thái của kết nối mới hoặc xác nhận công việc mới. Các thao tác RPC không được phát lại ngầm định; chỉ những thao tác có thể thử lại tường minh và có tính lũy đẳng mới kích hoạt cơ chế thử lại.

`OmnitronNodes.getMeshStatus()` bao gồm `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` và `lastPullAt`. Các dấu thời gian này mô tả các quan sát tại thời điểm đo, không phải sự đảm bảo giữa các lần thăm dò. Console làm mới hộp thoại chẩn đoán đang mở mỗi năm giây và tạm dừng gửi yêu cầu khi hộp thoại bị ẩn hoặc đang bận.

## Dịch vụ cổ điển và công việc đã hoàn thành {#classic-services-and-completed-work}

Các ứng dụng được khởi chạy thông qua `script` khai báo `readiness` trong mục cấu hình ecosystem của chúng. Nếu thiếu khai báo này, chúng sẽ duy trì trạng thái `degraded` với lý do `readiness_not_configured`: chỉ riêng trạng thái `online` không khẳng định tính sẵn sàng. Các ứng dụng bootstrap gốc sử dụng `hooks.onHealthCheck`; các đầu dò HTTP tùy chọn có thể bổ sung cho đánh giá đó.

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

Một đầu dò HTTP yêu cầu mã trạng thái kỳ vọng (mặc định là 200), từ chối chuyển hướng và có thể tùy chọn khớp chính xác các trường JSON cấp cao nhất. Cơ chế này kiểm tra một hợp đồng đã khai báo, chứ không kiểm tra toàn bộ các nghiệp vụ. Hãy dùng `/` không kèm `expect` cho frontend; dùng các trường nghiệp vụ cho dịch vụ. Phản hồi được giới hạn tối đa 64 KiB; dữ liệu chẩn đoán không bao giờ chứa nội dung phản hồi hoặc chuỗi truy vấn của URL. Thông tin xác thực nhúng trong URL sẽ bị từ chối.

Đối với một background worker cổ điển, hãy khai báo một đầu dò `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Báo cáo **sau khi công việc thực sự hoàn tất**, không báo cáo theo bộ định thời tách rời khỏi công việc đó:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Các lỗi nên công bố trạng thái `unhealthy` kèm tên các bước kiểm tra thất bại và gợi ý khôi phục. Một báo cáo `degraded` ban đầu có thể giải thích rằng chu kỳ đầu tiên vẫn đang chờ xử lý. Hãy `await` mỗi lần ghi; hàm trợ giúp sẽ thay thế một cách nguyên tử tệp có quyền mode-0600. Bên ngoài supervisor, khi không có đường dẫn báo cáo nào được cấu hình, thao tác này là một no-op. Không có heartbeat khỏe mạnh tự động nào. Hãy đặt giới hạn độ mới đủ bao phủ công việc thực tế cộng với khoảng thời gian nhàn rỗi bình thường; một báo cáo bị thiếu, quá hạn, sai định dạng hoặc có dấu thời gian ở tương lai sẽ khiến kiểm tra sẵn sàng thất bại.

Omnitron truyền `OMNITRON_HEALTH_FILE` (được phân giải theo `cwd` của ứng dụng) và một `OMNITRON_RUN_ID` mới cho mỗi lần khởi chạy cổ điển. Các wrapper phải kế thừa những biến này. Báo cáo từ một lần khởi chạy trước đó sẽ bị từ chối. Các ngôn ngữ khác có thể công bố một cách nguyên tử cùng hợp đồng JSON UTF-8 này:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` là thời gian Unix tính bằng mili-giây tại thời điểm hoàn tất; hãy dùng thời gian thực tế, không dùng giá trị ví dụ này. Báo cáo chấp nhận từ 1–32 bước kiểm tra có tên và kích thước tối đa 64 KiB. Các symlink và tệp đặc biệt bị từ chối. Một lỗi tổng thể không thể bị che giấu bởi các bước kiểm tra đạt yêu cầu. Các bootstrap worker sử dụng health hook của Titan thay cho tệp heartbeat.

Các phép đo được thực hiện theo nhu cầu từ phía các thành phần đọc trạng thái sức khỏe. Các lượt đọc đồng thời dùng chung một đầu dò; kết quả được lưu đệm trong `intervalMs` (mặc định 5 giây). Thay đổi cấu hình hoặc lần khởi chạy mới sẽ làm mất hiệu lực bộ đệm đó. Các chuyển đổi trạng thái tạo ra sự kiện log daemon `application.readiness.changed`. Lệnh CLI `health`, các đầu dò `health-check` đã khai báo và Console đều sử dụng cùng các phép đo này. Sau khi thêm khai báo heartbeat, hãy khởi động lại worker tương ứng để nhận các biến kênh giao tiếp.

### Bản phát hành bất biến {#immutable-releases}

Người vận hành có thể bổ sung kiểm tra sẵn sàng HTTP mà không cần chỉnh sửa bản phát hành đã cài đặt. Trong tệp `~/.omnitron/config.json` của nút, `applicationReadiness` ánh xạ chính xác tên ứng dụng đầy đủ tới cùng hợp đồng đầu dò đó. Ví dụ:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Hãy gộp trường này vào cấu hình daemon hiện có; không thay thế các thiết lập khác. Một lần khởi động lại daemon có kiểm soát sẽ kích hoạt cấu hình này. Ký tự đại diện và việc chèn heartbeat bị từ chối. Đây là phương án dự phòng khi ứng dụng chưa có khai báo sẵn sàng; khai báo thuộc về bản thân ứng dụng luôn được ưu tiên hơn. Kiểm tra sức khỏe nghiệp vụ gốc luôn được giữ nguyên. Một bản phát hành ứng dụng mới nên tự khai báo hợp đồng của mình, cho phép gỡ bỏ cấu hình dự phòng của người vận hành này trong quá trình triển khai thông thường.

## Trạng thái container và ý định của stack {#container-state-and-stack-intent}

Chỉ báo Docker đọc dữ liệu từ Docker và sổ đăng ký stack cục bộ. Các container của một stack cục bộ đang bật hoặc đang chạy là bắt buộc: các container bị thiếu hoặc đã dừng sẽ làm kiểm tra sức khỏe thất bại. Các healthcheck ở trạng thái unhealthy/starting vẫn được hiển thị. Một container đã dừng sạch sẽ của một stack cục bộ được biết là đã tắt sẽ được báo cáo là ngừng hoạt động có chủ đích; healthcheck lỗi cũ của nó không bị coi là lỗi hiện tại. Cơ chế này không bao giờ khởi động, xóa hay tạo lại container. Một container đã dừng và bị loại khỏi **danh mục reconciler hiện tại** của stack đang hoạt động sẽ được báo cáo là đã ngừng sử dụng. Chỉ riêng tên stack trùng khớp không thể chứng minh trạng thái ngừng sử dụng. Một container đã ngừng sử dụng nhưng vẫn đang chạy sẽ giữ ở mức cảnh báo, và các container bắt buộc bị thiếu vẫn gây lỗi.

Quyền sở hữu không xác định là một cảnh báo, không phải bằng chứng cho thấy một container là dư thừa. Cấu hình chưa được tải, các stack chưa được đăng ký và lỗi đọc trạng thái mong muốn vẫn được hiển thị tường minh. Hãy kiểm tra cấu hình dự án, quá trình khởi động stack và log của container trước khi thay đổi ý định triển khai. Việc Docker không khả dụng sẽ làm chỉ báo thất bại ngay cả khi trạng thái reconciler được lưu đệm từng khẳng định là sẵn sàng. Tất cả các lý do lỗi xảy ra đồng thời đều được giữ lại.

## Tính sẵn sàng ở tầng nghiệp vụ {#domain-readiness}

Trạng thái tiến trình và tính sẵn sàng trả lời những câu hỏi khác nhau. `online` có nghĩa là tiến trình được giám sát đang chạy. Một worker có vòng lặp sự kiện hoạt động bình thường vẫn có thể không ghi được dữ liệu hoặc không hoàn thành được tác vụ nghiệp vụ của nó.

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

Hãy nêu rõ tên phần phụ thuộc hoặc luồng dữ liệu bị lỗi. Bao gồm mã lỗi ổn định, điều kiện quan sát được, tác động lên dịch vụ và bước kiểm tra hữu ích tiếp theo. Trả về các thông tin này trong `checks[].message`; một đối tượng `details` riêng tư không được chuyển tiếp như các mục kiểm tra chẩn đoán. Daemon sẽ gắn tiền tố tên ứng dụng/tiến trình và đưa cùng các thông điệp này tới `omnitron health <app>` và giao diện sức khỏe ứng dụng của Console.

- Kiểm tra công việc hoàn tất thành công và độ mới của dữ liệu, không chỉ kiểm tra khả năng kết nối. Redis có thể trả lời `PING` trong khi từ chối ghi do lỗi OOM; một bộ thu thập có thể nhận các sự kiện nhưng không lưu bất kỳ sự kiện nào.
- Tính đến mọi luồng dữ liệu bắt buộc. Kết quả bị thiếu, chu kỳ quá hạn và phản hồi không đọc được không được phép trở thành khỏe mạnh thông qua một danh sách rỗng hoặc một trạng thái mặc định.
- Giữ nguyên kết luận lỗi của worker khi chuyển đổi từ một cấu trúc sức khỏe cũ hơn. Không nâng hạng trạng thái thành đạt chỉ vì bộ chuyển đổi không xác định được nguyên nhân.
- Ghi log các chuyển đổi lỗi và phục hồi bằng logger có cấu trúc của Titan. Bao gồm định danh tài nguyên và bằng chứng, bỏ qua các lần thăm dò khỏe mạnh không thay đổi, đồng thời tránh ghi bí mật và payload yêu cầu thô.
- Chỉ khôi phục trạng thái khỏe mạnh sau khi công việc bắt buộc thành công. Việc kết nối lại một nguồn dữ liệu có thể khiến một cửa sổ dữ liệu bị thiếu hụt trong vài phút; hãy giữ lại lời giải thích đó cho đến khi cửa sổ dữ liệu sử dụng được. Không xóa bằng chứng lỗi hoặc tự tạo dữ liệu bị thiếu.

Để tổng hợp các bước kiểm tra nghiệp vụ đã hoàn tất thành một `AppHealthAnswer` duy nhất mà không phải chạy lại các đầu dò (đồng thời vẫn giữ lại các lỗi không nghiêm trọng được dung thứ), hãy sử dụng `aggregateAppHealth(checks, { running, nonCritical })` được export từ `@omnitron-dev/omnitron/health`.

Để xác minh các bảng, cột và khóa ngoại PostgreSQL bắt buộc trong quá trình khởi động mà không kéo theo runtime daemon của Omnitron, hãy import trình kiểm tra schema độc lập từ `@omnitron-dev/omnitron/readiness` (được export lại từ `@omnitron-dev/titan-database/readiness`):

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

Đối với các thử nghiệm đã đăng ký, hãy đặt các bộ điều hợp chẩn đoán bên ngoài các tạo phẩm worker bất biến. Xác minh các tạo phẩm đã ghim trước và sau khi kích hoạt, và chỉ khởi động lại worker bị ảnh hưởng. Quá trình khôi phục vận hành không được âm thầm tạo ra một bản triển khai mới dưới một danh tính thử nghiệm đang tồn tại.

## Giám sát tác vụ bảo trì bằng cùng một hợp đồng sức khỏe {#supervise-maintenance-with-the-same-health-contract}

Khai báo tác vụ bảo trì hạ tầng dưới dạng một ứng dụng trong hệ sinh thái khi nó cần vòng đời độc lập. Sử dụng Titan Scheduler cho khoảng thời gian chạy định kỳ, ngăn chặn chạy chồng chéo và tắt ứng dụng an toàn. Trả về các kiểm tra có đặt tên qua `onHealthCheck`, để CLI và Console báo cáo cùng một chính sách, lần thực thi hoàn tất gần nhất, dung lượng của thành phần phụ thuộc và hành động khôi phục. Chỉ riêng một nhịp kích hoạt của bộ lập lịch không phải là bằng chứng cho thấy thao tác đã thành công.

Đối với một pipeline luồng bền vững, một chính sách dọn dẹp an toàn cần cả ngưỡng thời gian tồn tại và xác nhận đã xử lý từ mọi nhóm consumer. Kiểm tra vị trí của các nhóm và các mục đang chờ xử lý một cách nguyên tử cùng với thao tác xóa; một ranh giới được tính từ lần quan sát trước đó có thể đã lỗi thời. Từ chối dọn dẹp khi thiếu consumer journal bắt buộc. Giới hạn khối lượng công việc trong mỗi chu kỳ và thử lại bằng cách tính toán lại ranh giới sau khi bị mất phản hồi. Mặc định thành phần bảo trì tái sử dụng ở chế độ chỉ quan sát; đặt việc chủ động xóa thành một chính sách triển khai tường minh.

Việc khôi phục dung lượng phải luôn khả thi ngay cả khi các thao tác ghi thông thường bị từ chối. Ví dụ, việc cắt gọn luồng nội tuyến gắn kèm `XADD` không thể giải phóng bộ nhớ khi Redis từ chối toàn bộ thao tác ghi với lỗi OOM. Hãy kiểm thử quá trình dọn dẹp độc lập dưới chính sự cố thực tế đó, cũng như các mục đang chờ xử lý, tồn đọng chưa đọc, nhiều consumer và trường hợp tạo consumer giữa lúc quan sát và lúc thực thi. Một chỉ báo dung lượng phải đọc hạn mức ghi và giữ nguyên trạng thái lỗi cho đến khi công việc hữu ích hoạt động trở lại.

Ghi log các chuyển đổi trạng thái và bản tóm tắt công việc có giới hạn, không ghi log mọi lần thăm dò thành công. Hiển thị chế độ chỉ quan sát và việc dọn dẹp bị chặn dưới dạng trạng thái sẵn sàng bị suy giảm, kèm theo lý do dữ liệu được giữ lại. Tách biệt tác vụ bảo trì khỏi các artifact ứng dụng bất biến khi việc thay đổi chính sách vận hành không được làm thay đổi phần triển khai đã đăng ký của một thử nghiệm. Hãy ghi tài liệu cả các giới hạn lưu giữ của chính producer; một cơ chế bảo vệ bảo trì không thể cam kết những đảm bảo mạnh hơn toàn bộ pipeline.

## Một hợp đồng độc lập với tầng truyền tải {#one-transport-independent-contract}

Import từ `@omnitron-dev/omnitron/diagnostics`, hoặc từ
`@omnitron-dev/titan/diagnostics` trong một ứng dụng Titan độc lập.

- `DiagnosticFinding`: `id` ổn định, mức độ nghiêm trọng, tiêu đề, bằng chứng và biện pháp khắc phục tùy chọn.
- `DiagnosticEvent`: một finding kèm theo `eventId`, dấu thời gian, nguồn, trạng thái phát sinh/đã giải quyết, và các định danh tương quan/tài nguyên tùy chọn.
- `DiagnosticSink.deliver(event)`: trả về biên nhận đã đưa vào hàng đợi/trùng lặp hoặc từ chối.
- `describeError`: định dạng chuỗi nguyên nhân lồng nhau có giới hạn và an toàn với tham chiếu vòng, bao gồm `AggregateError` và mã lỗi driver cơ sở dữ liệu. `describeError(error, 0, sensitiveValues)` cũng ẩn các giá trị thông tin xác thực được cung cấp trước khi cắt ngắn thông điệp hoặc nguyên nhân lồng nhau; sử dụng nó khi lỗi của tiến trình con có thể chứa thông tin xác thực dưới dạng tham số vị trí.
- `sanitizeDiagnostic`: xác thực hợp đồng, lọc theo danh sách cho phép các trường, ẩn các dạng thông tin xác thực phổ biến và giới hạn độ dài văn bản/bằng chứng trước khi gửi.

Chỉ gửi các dữ kiện vận hành. Việc ẩn thông tin xác thực là một lớp phòng vệ, không phải sự cho phép để đưa vào nội dung request, dữ liệu cá nhân, giá trị SQL literal hoặc metadata tùy ý. Stack thô, header và các đối tượng payload không được adapter chuyển tiếp.

## Adapter thông báo Titan tùy chọn {#optional-titan-notification-adapter}

Các tích hợp riêng cho từng nền tảng nhắn tin được tách biệt có chủ đích. Cầu nối phổ quát sử dụng tầng truyền tải `titan-notifications` đã cấu hình, cùng hàng đợi, chính sách thử lại và DLQ của nó. Nó không tạo ra engine phân phối cạnh tranh nào và không gửi bất kỳ thứ gì cho đến khi được kết nối và gọi tường minh.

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

Đăng ký một consumer trước khi phát hành thông điệp. Các thông điệp sử dụng kiểu `operational.diagnostic` và metadata `schemaVersion: 1`. Kênh mặc định là `diagnostics.operational`; các sự kiện critical/error yêu cầu mức độ ưu tiên urgent/high. Cơ chế khử trùng lặp sử dụng định danh sự kiện và bước chuyển trạng thái với cửa sổ truyền tải 24 giờ. Hãy tái sử dụng cùng một định danh qua các lần thử lại. Việc gửi ngoài cửa sổ đó có thể gây trùng lặp, và bên nhận phải luôn đảm bảo tính lũy đẳng (idempotent). Biên nhận đã đưa vào hàng đợi chỉ xác nhận phía broker. Xác nhận từ consumer, các lần thử lại và việc xử lý DLQ quyết định quá trình phân phối tiếp theo; không có cam kết exactly-once đầu-cuối nào được đưa ra.

`DiagnosticDeliveryError` có nghĩa là không có consumer hoặc việc phát hành chưa được xác nhận. Một luồng bị lỗi sẽ từ chối toàn bộ quá trình fan-out, ngay cả khi các luồng khác đã chấp nhận nó. Hãy thử lại với cùng một định danh sự kiện: các luồng đã xác nhận sẽ khử trùng lặp lần thử lại đó, trong khi các luồng bị lỗi có thể tiếp nhận nó. Các sự cố Redis và xác nhận không hợp lệ không bao giờ được tính là bản trùng lặp. Nguyên nhân ở tầng truyền tải được giữ lại kèm theo việc ẩn thông tin xác thực, bao gồm cả trường hợp một observer lỗi gặp sự cố song song với quá trình phát hành. Điều này cho phép một producer bền vững hiện có giữ lại bản ghi đang chờ xử lý cho đến khi mọi luồng khớp đều xác nhận sự kiện.

Các khóa khử trùng lặp tường minh giữ nguyên dấu câu thông qua mã hóa phần trăm. Khi nâng cấp, các khóa trước đây bị thay đổi bằng phép thế dấu gạch dưới sẽ bắt đầu một cửa sổ khử trùng lặp mới trên broker. Tính lũy đẳng của consumer phải bao phủ cả các lần thử lại vượt qua ranh giới triển khai đó.

## Kết nối với hộp thư đi cảnh báo Omnitron hiện có {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` chuyển đổi payload của `monitoring.alertSink` sang hợp đồng dùng chung. Hãy gọi hàm này từ phương thức được công khai đã cấu hình làm alert sink của bạn. Nó giữ nguyên các định danh ổn định qua các lần thử lại và tạo ra các định danh sự kiện riêng biệt cho trạng thái kích hoạt và đã giải quyết.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Hộp thư đi cảnh báo hiện tại gửi các chuyển đổi cảnh báo nghiêm trọng tới các sink đã cấu hình. Adapter này không tự động chuyển tiếp mọi dòng log hoặc các finding lúc chạy. Dấu thời gian của nó ghi nhận thời điểm tiếp nhận tại adapter; định danh cảnh báo gốc vẫn khả dụng để đối chiếu tương quan. Định tuyến nền tảng nhắn tin, thông tin xác thực, chính sách người nhận và quy trình leo thang cảnh báo là trách nhiệm của consumer cần bổ sung riêng.

## Danh sách kiểm tra chèn lỗi {#failure-injection-checklist}

Kiểm thử các tình huống truy cập bị từ chối, cơ sở dữ liệu không thể kết nối, lỗi rollback, thiếu consumer cảnh báo, trình xử lý sự kiện bị từ chối và khả năng phục hồi sau mỗi sự cố tạm thời. Kiểm tra nguyên nhân gốc, trạng thái sức khỏe và mã thoát, sau đó xác minh rằng các lần thử lại không lặp lại những hiệu ứng đã được commit. [Các đảm bảo về migration](migrations.md) mô tả các ranh giới giao dịch và checksum được sử dụng bởi mọi tầng của framework.


## Cạn kiệt lưu trữ và quyền sở hữu thực thi {#storage-exhaustion-and-execution-ownership}

Một thao tác ghi trạng thái nền bị lỗi được quan sát ngay lập tức và được tiến trình sở hữu thường trú giữ lại. Nó không trở thành một unhandled promise rejection. Các snapshot của owner báo cáo số lượt ghi đang chờ, số lần ghi thất bại và lỗi lưu trữ bền vững hiện tại; `execution.state-persistence` cung cấp cùng finding đó trong trạng thái sức khỏe của CLI và Console. Một thao tác snapshot **đầy đủ** thành công sau đó hoặc thao tác xóa sạch trạng thái có thể khôi phục tính bền vững của trạng thái hiện tại. Cho đến lúc đó, thao tác đẩy trạng thái của owner sẽ từ chối và không thể chứng nhận tắt sạch.

Chỉ báo sức khỏe `log-sinks` báo cáo các lỗi đích ghi ở backend và các khoảng trống byte. `execution.log-sinks` báo cáo bằng chứng tương đương của tiến trình sở hữu thường trú. Các journal khỏe mạnh vẫn tiếp tục nhận bản ghi khi một đích khác đã đầy. Các lần ghi thành công sau đó không xóa đi các byte chưa được xác nhận hoặc đã bị bỏ qua trước đó, và nội dung lỗi truyền tải tùy chỉnh được loại khỏi phản hồi sức khỏe. Hãy kiểm tra dung lượng sink và các journal còn lưu giữ trước khi đưa ra khẳng định về tính đầy đủ của dữ liệu lịch sử.

Chỉ riêng mã thoát bằng 0 của backend không chứng minh một lần tắt nền tảng có chủ đích. Khi owner đã dừng, bộ giám sát yêu cầu biên nhận `clean:true` khớp với PID của owner mà nó quan sát được và phiên khởi động máy chủ hiện tại trước khi thoát với trạng thái đã dừng. Một biên nhận bẩn, bị thiếu hoặc lỗi thời sẽ giữ guardian ở trạng thái bị chặn kèm theo lý do đối soát; nó không bao giờ khởi chạy một owner khác đè lên các tiến trình ứng dụng còn sống. Nếu chính tệp trạng thái của supervisor không thể ghi được, trạng thái nội bộ của nó sẽ lưu giữ lỗi lưu trữ bền vững đó trong bộ nhớ.

Trên các master được quản lý có `storageRoots` ảo, `ControllerMetricsStorage` bảo vệ phần dự trữ của máy chủ bằng cách trì hoãn các thao tác ghi chỉ số PostgreSQL khi xuống dưới ngưỡng dự trữ `1/16` (trong khi vẫn giữ các đợt quét lưu giữ hoạt động) và điều tiết các gauge định kỳ lặp lại (`sampledOut` so với `droppedSamples`; xem [bảo vệ dự trữ máy chủ ảo](./observability.md#virtual-host-reserve-protection)). Các bộ lập lịch batch tin cậy được hậu thuẫn bởi [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) sẽ ném ra `StorageJournalFullError` (`reason: 'limit' | 'storage'`) khi đạt hạn mức hoặc giới hạn khe của journal, giữ lại các đặt chỗ theo phiên bản ở trạng thái sẵn sàng xuyên suốt các lần từ chối dung lượng cho đến khi được thu hồi đã xác minh qua `declineReady`, cung cấp `recoverCommitted` (kèm tùy chọn gán phiên nhận độc quyền qua `guardStorageRecovery` / `readStorageRecovery` và `storageRecoveryDigest`), các biên nhận commit tùy chọn bật `retainCommit: true` (`readCommitted` và `acknowledgeStorageCommit` dùng chung 256 khe của controller), cùng với `readObligation` và `readClaim` chỉ đọc (cho các phê duyệt `storage-job/2` có bằng chứng) trên `TrustedJournal`, đối soát các lần gửi bị gián đoạn qua `reconcile(id)` trên handle `bindStorageJob(...)` mà không cấp đặt chỗ mới, và gắn các worker tin cậy chuyên dụng thông qua `@omnitron-dev/omnitron/storage-bootstrap`.
