---
sidebar_position: 10
id: "vi/omnitron/observability"
slug: "/vi/docs/omnitron/observability"
title: "Khả năng quan sát"
description: "Cách thức luồng log, metric, trace và tín hiệu trạng thái vận hành xuyên suốt Omnitron."
locale: "vi"
canonicalId: "omnitron/observability"
canonicalSha256: "e94d594f06535bdf"
---

# Khả năng quan sát {#observability}

Các ứng dụng được giám sát có thể phát ra log, metric, trace và tín hiệu trạng thái (health) thông qua Titan và Omnitron. Những tín hiệu khả dụng phụ thuộc vào các module ứng dụng, cấu hình đo đạc và bộ lưu trữ đã thiết lập. Việc daemon đang chạy không đồng nghĩa với việc hệ thống đã được gắn đo đạc đầy đủ. Cấu hình cơ sở không yêu cầu triển khai riêng Prometheus, Loki hay Tempo.

Trang này mô tả toàn diện các pipeline đó để bạn biết cần
điều chỉnh thông số nào và kiểm tra bộ lưu trữ nào khi có sự cố
xảy ra.

Đã kiểm chứng đối chiếu với `apps/omnitron/src/{observability,monitoring,services}/`.

## Bốn pipeline chính {#the-four-pipelines}

| Tín hiệu | Thành phần phụ trách | Lưu trữ | Điểm truy xuất |
| ------ | ----- | ------- | -------- |
| **Logs** | Bộ thu nhận Titan PM + `LogManager` + `LogCollectorService` | Nhật ký chuyển phát SQLite riêng tư; các tệp theo từng ứng dụng; bảng `logs` trên PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrics** | `MetricsBridge`, bộ lưu trữ Titan và `OmnitronSync` | PostgreSQL trên controller, lịch sử SQLite và outbox trên worker | CLI và Console truy vấn `OmnitronMetrics` |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), có bộ đệm ghi | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Health** | `OmnitronHealth` (probe ứng dụng/hạ tầng) + trình giám sát trạng thái `OmnitronNodes` (toàn cụm) | cửa sổ trượt trong state-store / lịch sử node | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Nhật ký (Logs) {#logs}

### Thu nhận, lưu trữ bền vững và phát lại {#capture-persistence-and-replay}

```mermaid
sequenceDiagram
  participant App as Fork or worker thread
  participant PM as Titan PM capture
  participant Journal as Private SQLite journal
  participant Backend as Omnitron backend
  participant DB as PostgreSQL or node SQLite
  participant Files as Application files
  App->>PM: stdout / stderr, including startup failures
  PM->>Journal: ID + source + capture time + message bytes
  Note over Journal: WAL + synchronous=FULL<br/>unfinished multiline records persist too
  Journal->>Files: Append with a durable file offset<br/>fsync
  Files-->>Journal: File projection confirmed
  Backend->>Journal: Read a bounded page
  Backend->>DB: Commit logs and node replication outbox together
  DB-->>Backend: Transaction committed
  Backend->>Journal: Confirm exact IDs and payload digests
  Note over Journal: Release only after both destinations confirm
```

Titan PM thiết lập cơ chế thu nhận đầu ra trước khi tiến trình sẵn sàng (readiness), bao gồm cả các worker được thay thế bởi pool. Một trình đọc UTF-8 xử lý từng pipe từ lúc khởi tạo đến EOF. Quá trình khởi tạo thất bại không đòi hỏi `WorkerHandle` phải tồn tại trước khi dữ liệu đầu ra đi tới bộ lưu trữ. Stdout và stderr từ các thực thể tiến trình khác nhau được gom tách biệt. Cùng một bản ghi chuẩn hóa sẽ cấp dữ liệu cho các tệp, cơ sở dữ liệu và cơ chế sao chép (replication).

Các tệp chuyển phát cục bộ là `data/application-logs.sqlite` và `data/backend-logs.sqlite` nằm dưới thư mục lưu trữ Omnitron đã cấu hình. Chúng sử dụng SQLite WAL với `synchronous=FULL` và quyền truy cập riêng tư. Các thông điệp đang chờ xử lý và bản ghi đã hoàn tất vẫn được bảo toàn khi tiến trình bị thay thế. Không áp dụng cơ chế loại bỏ bản ghi cũ nhất trước đối với các log chưa được xác nhận. Quá trình khôi phục kiểm tra cả lần khởi động máy chủ (host boot) và danh tính khởi chạy tiến trình của trình ghi, không chỉ dựa vào PID. Hệ thống định kỳ rà soát lại các bản ghi chưa hoàn thành, nhờ vậy một backend trước đó bị dừng sau khi bàn giao sẽ không làm chúng bị mắc kẹt cho đến lần khởi động lại tiếp theo. Nếu không thể xác minh vòng đời của trình ghi gốc, các byte đó sẽ tiếp tục ở trạng thái chờ kèm theo thông tin chẩn đoán rõ ràng; chúng không bị chốt hoàn tất khi trình ghi vẫn có thể đang lắp ghép dữ liệu. Trên macOS, mọi trình đọc tiến trình đều sử dụng boot-session UUID và dấu thời gian khởi sinh được ghi nhận tường minh theo UTC. Các dấu thời gian cũ không lưu giữ múi giờ: việc thay đổi cách hiển thị hoặc danh tính pha trộn giữa dạng cũ và UTC không chứng minh được rằng trình ghi đã thoát. Các byte chưa hoàn tất của nó vẫn ở trạng thái chờ cho đến khi tiến trình thực sự kết thúc ở mức hệ điều hành hoặc ghi nhận được sự thay đổi xác thực của lần khởi động máy chủ. Nếu bộ thu nhận không thể ghi vào nhật ký (journal) của mình, pipe sẽ bị tạm dừng và cùng frame đó sẽ được thử ghi lại. Hãy giám sát dung lượng lưu trữ khả dụng: áp lực ngược (backpressure) cuối cùng có thể chặn đứng một ứng dụng tiếp tục ghi vào pipe đã đầy.

Phản hồi từ cơ sở dữ liệu chỉ được xác nhận sau khi giao dịch bao ngoài được commit. Xác nhận trên PostgreSQL yêu cầu `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` và bảng `logs` có ghi WAL. SQLite bền vững yêu cầu chế độ WAL với `FULL`/`EXTRA`, hoặc disk rollback journal với `EXTRA`. Các dòng cục bộ của slave và outbox sao chép dùng chung một giao dịch. Các lần thử lại giữ nguyên ID ban đầu; nội dung xung đột dưới một ID đã tồn tại sẽ được giữ lại và báo cáo, tuyệt đối không ghi đè.

Lỗi cơ sở dữ liệu và outbox sử dụng trình định dạng chẩn đoán giới hạn kích thước của Titan, bao gồm cả các lỗi kết nối bên dưới của một `AggregateError` có thông điệp rỗng. Các dạng thông tin xác thực phổ biến đều được che giấu. Việc xác nhận thất bại sẽ từ chối lượt xả hàng đợi hiện tại và giữ nguyên các bản ghi đó cho lần thử lại sau; nó không lặp ngay lập tức trong quá trình xác nhận của owner hoặc lúc tắt hệ thống. Trạng thái tiếp nhận trên CLI và Console dùng chung nguồn đọc này và hiển thị riêng biệt các lỗi tiếp nhận, lỗi local-journal và lỗi owner-journal. Một lỗi rỗng do backend phiên bản cũ báo cáo vẫn được tính là thất bại, kèm theo thông báo rõ ràng rằng thông tin chi tiết không khả dụng.

Cơ chế xuất dữ liệu ra tệp có quy trình xác nhận riêng. Trước khi ghi nối thêm, journal ghi lại danh tính tệp và vị trí offset ban đầu. Sau sự cố sập hệ thống, các byte khớp hoàn chỉnh được chấp nhận một lần; trường hợp ghi nối dở dang được chứng minh sẽ được phát lại từ offset đó. Các byte không liên quan hoặc đã bị thay thế sẽ tạo ra chẩn đoán và được giữ nguyên vẹn. Việc xoay vòng tệp và nén được tuần tự hóa cùng với thao tác ghi nối thêm. Chính sách lưu giữ tệp có thể xóa các bản lưu trữ lịch sử đã được xác nhận dựa theo `maxSize`/`maxFiles`; nó không loại bỏ các bản ghi đang chờ chuyển phát.

### Thời gian và thông điệp nhiều dòng {#time-and-multiline-messages}

- Một thông điệp có cấu trúc giữ nguyên dấu thời gian được cung cấp. PostgreSQL lưu trữ đến đơn vị microsecond; dấu thời gian gốc cũng được bảo toàn trong metadata thu nhận. Thứ tự sắp xếp không bao giờ tự tạo ra phần lẻ của giây. Trình tự thu nhận và các ID ổn định tách biệt với thời gian phát sinh sự kiện.
- Các thông điệp phi cấu trúc mang thời gian tiến trình cha đọc lần đầu từ pipe. Đó là thời gian thu nhận, không phải bằng chứng về thời điểm tiến trình con tạo ra văn bản. Chi tiết bản ghi phân biệt rõ thời gian là `reported`, `captured`, `inferred` hoặc dạng cũ `observed`.
- Các dòng JSON xác định ranh giới tường minh. Các dòng tiếp nối thụt lề và phần stderr phi cấu trúc liên tiếp được ghép lại theo từng tiến trình/luồng cho đến ranh giới có cấu trúc tiếp theo hoặc sau 100 ms không có dữ liệu. Đầu ra văn bản thuần túy tùy ý không có giao thức ranh giới thông điệp phổ quát; hãy sử dụng JSON có cấu trúc phân cách bằng ký tự xuống dòng để ứng dụng xác định ranh giới chính xác.
- Một bản ghi nhiều dòng đang chờ hoàn tất được ghi vào journal trước khi được coi là đã tiếp nhận. Nếu owner bị ngắt quãng, các byte đó vẫn có thể khôi phục được. Các dòng vật lý vượt quá 256 KiB sử dụng các phân mảnh liên kết; các bản ghi nhiều dòng quá khổ giữ lại tham chiếu tiếp nối. Ranh giới phân mảnh là metadata tường minh, chứ không phải văn bản bị loại bỏ.
- Các tiêu đề định dạng đẹp chỉ chứa giờ trong ngày đòi hỏi phải suy luận ngày. Đầu ra lịch sử không có ngày tháng vẫn giữ nguyên tính không xác định; cách triển khai này không tự gán ngược dấu thời gian cho các tệp cũ.

### Tệp log và lỗi khởi động {#files-and-startup-failures}

Các ứng dụng độc lập ghi vào `logs/{app}/app.log`; các ứng dụng thuộc dự án ghi vào `projects/{project}/{stack}/logs/{app}/app.log`. Các bản ghi lỗi và nghiêm trọng cũng được ghi vào `error.log`. Các tệp JSON bao gồm metadata thu nhận `_omnitron`. Daemon ghi vào `logs/omnitron.log`. Các giá trị mặc định vẫn là `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; cấu hình ghi đè theo từng ứng dụng sử dụng `observability.logging`.

Các trình bảo vệ điểm vào gốc (native entry guards) bao quát quá trình import và khởi tạo trước khi Titan sẵn sàng. Chúng báo cáo đồng bộ một thông tin lỗi có cấu trúc gồm thời gian UTC, ID, thành phần và stack ra stderr, đồng thời lưu giữ một tệp nguồn riêng tư trong `$OMNITRON_HOME/data/startup-failures`. Backend hoạt động tiếp theo sẽ nhập các tệp này thông qua journal bền vững với điểm kiểm tra nhập nguyên tử. Việc khởi động lặp lại không làm trùng lặp bản ghi. Hãy giữ lại các tệp nguồn này làm bằng chứng; một lỗi lưu trữ vẫn có thể khiến stderr trở thành đích lưu dấu khả dụng cuối cùng.

Chế độ xem đuôi log trên bộ nhớ (in-memory tail) là một khung nhìn tiện ích có giới hạn kích thước. Lịch sử cơ sở dữ liệu, hàng đợi chuyển phát bền vững và các tệp đã xoay vòng có thời gian lưu giữ và mức độ khả dụng riêng biệt; việc cửa sổ trực tiếp đã đầy không đồng nghĩa với việc không còn bản ghi nào khác tồn tại.

Quá trình xuất dữ liệu ra tệp trong `LogManager.dispose()` có hạn mức thời gian mặc định là năm giây,
có thể cấu hình thông qua `LogManagerConfig.shutdownProjectionTimeoutMs`. Một bản ghi đang được xử lý
sẽ hoàn tất trước khi journal đóng lại; bản ghi tiếp theo sẽ bị hoãn lại khi
hết hạn mức thời gian. Cơ chế này giới hạn việc xả tồn đọng, chứ không giới hạn một lời gọi I/O
đang bị treo ở mức hệ điều hành. Các bản ghi bị hoãn và ý định ghi nối thêm vẫn nằm trong SQLite và được phát lại sau
lần khởi động tiếp theo với cùng ID và offset. Các tiến trình gọi giải phóng đồng thời sẽ chờ cùng một
tác vụ hoàn tất. Điều này ngăn việc tồn đọng tệp dẫn xuất quá lớn giữ chân vô thời hạn
biên nhận tắt hệ thống của owner; nó không loại bỏ hay xác nhận các bản ghi chưa được ghi.
Một lời gọi `flush()` tường minh bên ngoài quá trình giải phóng vẫn chờ quá trình xuất tệp hoàn tất.

### Nhật ký của owner và supervisor {#owner-and-supervisor-journals}

Execution owner thường trú sở hữu các worker pool ngay cả khi backend được thay thế.
Luồng stdout có cấu trúc của nó bao gồm lý do thay thế worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) và các lần thoát tiến trình. Việc chỉ giữ lại
stderr sẽ làm mất các sự kiện này, bao gồm cả các lỗi do JSON logger phát ra.

Các tác vụ launchd được tạo ra sẽ giữ lại cả stdout và stderr. Ở chế độ thường trú,
owner ghi vào `$OMNITRON_HOME/execution/owner-service.log` và backend
guardian ghi vào `$OMNITRON_HOME/execution/supervisor.log` (bên dưới thư mục thực thi
đã cấu hình khi được ghi đè). Việc kết xuất unit theo chương trình có thể thiết lập một
`stdoutLog` riêng; nếu không, cả hai luồng sẽ dùng chung `stderrLog`. Các đường dẫn bị loại bỏ,
tương đối và chứa ký tự điều khiển đều bị từ chối. Các systemd unit được tạo ra
sẽ định tuyến tường minh cả hai luồng tới journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Các nhật ký supervisor gốc này tách biệt với kho lưu trữ log ứng dụng
và chính sách lưu giữ của nó. Hãy áp dụng chính sách lưu giữ journal của máy chủ hoặc xoay vòng tệp cho chúng.
Việc chỉnh sửa một unit đã cài đặt không kết nối lại các bộ mô tả tệp của một tiến trình đang chạy.
Hãy xem xét các định nghĩa cũ và mới, giữ nguyên cấu hình runtime và cấu hình riêng tư
ban đầu, đồng thời lên lịch khởi động lại owner có kiểm soát; thao tác này sẽ khởi động lại các ứng dụng
của owner. Việc chuyển giao chỉ riêng backend sẽ giữ nguyên cơ chế ghi log của owner. Các bản ghi
đã bị loại bỏ bởi một unit cũ hơn không thể khôi phục lại được.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc & trả về các mục log (lưu ý: bộ lọc toàn văn là `search`, không phải `grep`; phân trang bằng `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Trả về `tail` mục gần nhất (mặc định 100) theo thứ tự thời gian — poll để theo dõi gần thời gian thực |
| `getLogStats()` | Số lượng đã lưu trữ chính xác và phạm vi lưu trữ; đây là truy vấn phân tích, không phải kiểm tra sức khỏe bằng polling |
| `getIngestionStats()` | Khả năng thu thập, số bản ghi/byte đang chờ bền vững, lỗi từ owner, lần commit DB được xác nhận gần nhất và lỗi ghi gần nhất; chi phí thấp khi poll |

`streamLogs` là một lời gọi "các mục gần đây" thân thiện với polling hơn là
một push subscription. `since` bao gồm cả mốc thời gian ranh giới của nó; hãy khử trùng lặp theo row ID. Phản hồi bị giới hạn bởi `tail`, vì vậy hãy sử dụng `queryLogs` để kiểm tra toàn bộ cửa sổ lịch sử hoặc các đợt bùng phát log lớn hơn phần tail trực tiếp.

### CLI {#cli}

```bash
omnitron logs --status              # same persistence verdict as Console Logs
omnitron --json logs --status       # structured queue, capability and commit evidence
omnitron logs                       # daemon log
omnitron logs api                   # one app
omnitron logs api -f -l warn -g err # follow + level filter + regex
omnitron logs api --file            # read directly from files (bypass daemon)
omnitron --json logs api            # JSON envelope with source and entries
omnitron logs sample/production/mail --node worker-1 -n 100
```

### Diễn giải thông tin chẩn đoán {#interpreting-diagnostics}

Console **Logs** và `omnitron logs --status` sử dụng cùng một kết quả đọc từ `OmnitronLogs.getIngestionStats()`. Để xác minh khởi chạy từ xa, RPC `OmnitronLogs.readLocalLaunchLogs(...)` chỉ dành cho `service_role` sẽ phân trang các hàng trong cơ sở dữ liệu `logs` cục bộ tại nút nhận (`nodeId IS NULL`) theo phạm vi các handle ứng dụng đã xác nhận và cửa sổ thời gian khởi chạy (nó không đọc các tệp stdout/stderr thô cục bộ). Trạng thái này mô tả backend đang được kết nối; việc chọn một node từ xa trong bảng log không biến bộ đếm thu thập cục bộ thành bằng chứng từ xa. Hãy kiểm tra thông tin chẩn đoán sao chép của node cho đường dẫn phân phối từ xa.

`lastCommitAt` là một lần commit cơ sở dữ liệu thành công, không phải dấu thời gian sự kiện mới nhất. `journal.pending` bao gồm các bản ghi đang chờ phân phối, và `journal.assembling` xác định các thông điệp vẫn đang được ghép nối. `ownerPending` là lượng tồn đọng quan sát được của owner. `lastError`, `ownerError` và các lỗi journal giải thích nguyên nhân thất bại; giá trị 0 ở một backend không khả dụng hoặc cũ hơn không bao giờ được coi là bằng chứng thay thế. Các bộ đếm mô tả vòng đời của trình thu thập hiện tại, không phải bằng chứng cho thấy dữ liệu lịch sử chưa từng bị mất.

`capture: legacy-owner` có nghĩa rõ ràng là owner đang chạy thiếu giao thức bền vững. Một bản cập nhật chỉ dành cho backend không thể sửa được tình trạng cắt bớt cũ, hàng đợi sự kiện dễ bay hơi hoặc việc thiếu dấu thời gian pipe của nó. Việc cập nhật owner đòi hỏi phải khởi động lại ứng dụng đã được phê duyệt. Không sử dụng một backend cũ với một owner mới như một bản rollback âm thầm: hãy khôi phục một cặp owner/backend khớp nhau và giữ nguyên toàn bộ các journal.

Trước khi thay thế một legacy owner, hãy lưu lại chính xác cặp bản phát hành owner/backend,
cấu hình giám sát, danh mục ứng dụng, cấu hình khởi động lại và các bản sao lưu SQLite
trực tuyến. Chuẩn bị bản ứng viên và bản rollback với cùng một dependency closure.
Trước khi dừng các ứng dụng, hãy đọc các khai báo bootstrap của chúng trong các tiến trình cô lập
bằng bản ứng viên, tệp thực thi Node thực tế và các tham số preload của máy chủ, cùng
thư mục làm việc của daemon. Chỉ kiểm tra import gói thôi sẽ không kiểm thử được
việc nạp tiến trình con. Các preload của framework phải được phân giải từ runtime đã cài đặt
ngay cả khi daemon thay đổi thư mục làm việc của nó; hãy giữ nguyên thư mục mà các định nghĩa
ứng dụng nhìn thấy.
Rút tải các ứng dụng một cách nhẹ nhàng, dừng cả hai supervisor, thay thế owner và backend
như một cặp đã được rà soát, sau đó khôi phục danh mục và trạng thái theo dõi đã lưu. Một lần khởi động lại
owner không thể chuyển giao các pipe và worker thread đang tồn tại; nó cần một cửa sổ bảo trì
ứng dụng có kiểm soát ngay cả khi các lần chuyển giao backend thông thường diễn ra liền mạch.

Chỉ chấp nhận quá trình chuyển đổi sau khi CLI và Console báo cáo thu thập bền vững, cơ sở dữ liệu
có một lần commit được xác nhận, không có lỗi owner/journal và các bản ghi đang chờ đã được
xác nhận. Hãy xác minh sức khỏe ứng dụng, tiến trình RPC/sao chép và các định danh
thử nghiệm bất biến như những bước kiểm tra riêng biệt. Chỉ một tiến trình đang chạy thôi là chưa đủ.
Rollback sẽ khôi phục cặp bản phát hành và cấu hình giám sát đã lưu, giữ lại
toàn bộ dữ liệu hiện tại và các journal phân phối; không khôi phục một snapshot cơ sở dữ liệu cũ đè lên
các bản ghi mới hơn. Các bản ghi lịch sử không có bằng chứng thu thập ban đầu sẽ vẫn giữ nguyên hạn chế đó
sau khi nâng cấp; dấu thời gian gốc của chúng không thể được tái tạo bằng cách gán nhãn lại.


Các hàng log thu gọn hiển thị thời gian sự kiện; siêu dữ liệu mở rộng bao gồm capture ID, tiến trình, luồng, số thứ tự, dấu thời gian đầy đủ và cơ sở thời gian. CLI JSON cũng bao gồm siêu dữ liệu tương tự. `LogEntryDto.timestamp` vẫn giữ đơn vị mili-giây epoch để đảm bảo tính tương thích; hãy sử dụng siêu dữ liệu để kiểm tra độ chính xác thập phân ban đầu.

## Chỉ số {#metrics}

### Luồng xử lý {#flow}

Daemon thu thập các quan sát tiến trình thông qua Titan. Các mẫu từ worker đi vào lịch sử cục bộ và hộp thư đi sao chép trong cùng một giao dịch SQLite. Controller kéo các mục đang chờ xử lý và ghi lịch sử kết quả vào PostgreSQL. CLI và Console đọc cùng một dữ liệu chẩn đoán lưu trữ. Xem [luồng dữ liệu chỉ số](./architecture.md#data-flow--metrics-aggregation).

### Lưu trữ bền vững và xác nhận chỉ số {#metric-persistence-and-confirmation}

Lịch sử chỉ số của daemon sử dụng các bộ chuyển đổi SQL của Titan: PostgreSQL trên các master và
SQLite trên các slave daemon đã cập nhật. Các truy vấn lịch sử của Console, dữ liệu chẩn đoán CLI và
chỉ báo trạng thái `metrics-storage` đều trỏ đến cùng một kho lưu trữ đó. Không có bảng chỉ số
chỉ dùng để ghi thứ hai nào được duy trì.

- Một lệnh gọi thu thập cục bộ sẽ đưa phép đo vào hàng đợi. `flush()` xác nhận rằng
  kho lưu trữ được chọn đã hoàn tất các thao tác ghi trong hàng đợi; `recordDurable()` trả về một
  biên nhận commit bền vững hoặc từ chối.
- Một slave commit từng chỉ số và mục hộp thư đi sao chép của nó một cách nguyên tử. Hàng đợi đang chờ xử lý
  của nó vẫn tồn tại qua quá trình thay thế daemon và kết nối lại cơ sở dữ liệu.
- Một master commit chỉ số đã nhận và kết quả `sync_ingested` một cách nguyên tử.
  Nếu thiếu phản hồi, mục nguồn đó vẫn ở trạng thái chờ xử lý; việc phát lại (replay) sẽ trả về
  kết quả hiện có mà không ghi chỉ số hai lần.
- Dấu thời gian mẫu gốc và nhãn nút nguồn được giữ nguyên qua quá trình truyền tải. Mỗi
  chu kỳ thăm dò chạy một trình lấy mẫu tiến trình duy nhất (ngăn chặn các trình lấy mẫu đồng thời trùng lặp),
  và registry Prometheus trực tiếp chỉ hiển thị chính xác các mẫu đã được commit bởi quá trình
  sao chép thay vì các giá trị tạm chưa được xác nhận; nó không phải là cơ sở dữ liệu lịch sử.
  Khi việc lưu giữ PostgreSQL bị trì hoãn do ghi chậm, quá trình dọn dẹp quá hạn sẽ thăm dò các khoảng
  thời gian yên tĩnh của trình ghi cục bộ/hàng đợi tồn đọng giữa các lần commit bản sao trước khi thử lại.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Lệnh đầu tiên bao gồm `storage.status` và phần tóm tắt/chi tiết tương tự như hiển thị trên
trang Metrics của Console. Cả CLI và Console đều diễn giải `MetricsStorageStatus`
thông qua `metricsStorageReading(status, now?)` từ
`@omnitron-dev/omnitron/metrics-storage-reading`, trả về `{ severity, summary, detail }`.
Hàm này phân biệt giữa lưu trữ bền vững, lưu trữ tạm thời (volatile) và không xác định,
số mẫu/byte đang chờ trong hàng đợi, số lượt ghi đã hoàn tất, lỗi, lỗi lưu giữ (bao gồm
các lượt dọn dẹp vacuum/WAL/ngân sách thời gian PostgreSQL bị trì hoãn), việc lấy mẫu
lưu trữ có chủ đích (`sampledOut` nối thêm `"<N> periodic readings kept live only by archive policy"` vào `detail` mà không phát sinh cảnh báo trong `issues`) và
các mất mát đã biết (`droppedSamples`). Bộ đếm thu thập/ghi mô tả thực thể MetricsService hiện tại, bao gồm
các lần thử lại đã được xác nhận. Lịch sử được nhập vào và các lần commit sao chép đến có bằng chứng
riêng; bộ đếm biên nhận sao chép giữ nguyên epoch theo dõi của chúng
trên đĩa. Một lời gọi RPC thành công hoặc một hàng đợi rỗng không thể thay thế cho xác nhận từ cơ sở dữ liệu.

#### Bảo vệ mức dự trữ trên máy chủ ảo và nhịp lưu trữ thích ứng {#virtual-host-reserve-protection}

Trên một master daemon được quản lý có cấu hình `storageRoots` ảo (xem
[Gốc lưu trữ và đặt trước theo lô](./infrastructure.md#storage-roots-and-batch-reservations)),
container DI sẽ kết nối `ControllerMetricsStorage` thay vì
`PostgresMetricsStorage` thông thường:

- **Kiểm tra bảo vệ mức dự trữ máy chủ trước khi ghi**: trước khi mở một giao dịch ghi chỉ số hoặc
  biên nhận PostgreSQL, controller sẽ kiểm tra lại cả hai gốc lưu trữ `vm` và `backing`
  (yêu cầu digest chính sách không đổi và các quan sát mới `< 30_000 ms`),
  trừ đi các phần đặt trước lưu trữ theo lô chưa tất toán (`reservedHostBytes`), và
  yêu cầu khoảng trống còn lại phải vượt trên **`1/16` mức dự trữ của mỗi volume** trên cả hai
  volume. Nếu một trong hai volume giảm xuống dưới ngưỡng đó hoặc số đọc của nó bị thiếu
  hay hết hạn, thao tác ghi sẽ bị trì hoãn mà không mở giao dịch PostgreSQL;
  các lần xả tự động theo ngưỡng sẽ lùi về `flushInterval` đã lên lịch trong khi
  các lượt quét lưu giữ (`cleanup`) vẫn tiếp tục chạy. Tràn bộ đệm sẽ làm tăng
  `droppedSamples`.
- **Nhịp lưu trữ thích ứng với độ trễ chuyển trạng thái (hysteresis)**: khởi đầu thận trọng ở
  chế độ áp lực (`60_000 ms` nhịp lưu trữ cho các gauge thu thập lặp lại của daemon, ứng dụng, trạng thái và
  Prometheus), chuyển sang tần suất đầy đủ (`0 ms` cho
  các gauge của daemon/ứng dụng/trạng thái, `5_000 ms` cho các gauge thu thập Prometheus) khi
  khoảng trống tối thiểu trên `vm` và `backing` đạt **`3×` mức dự trữ**, và
  quay lại chế độ áp lực khi giảm xuống dưới **`2×` mức dự trữ**.
- **Tín hiệu luôn được lưu trữ và độ mới dữ liệu trực tiếp**: các thay đổi trạng thái (`app_status`,
  `app_restarts`, `app_instances`, bộ đếm request/error), đặt lại uptime,
  các mẫu có caller ID, `recordTyped` và `recordDurable` luôn bỏ qua
  bước lấy mẫu. Các quan sát định kỳ bị lược bỏ sẽ làm tăng `sampledOut` (không bao giờ tăng
  `droppedSamples`) trong khi vẫn làm mới bộ nhớ đệm trực tiếp trong bộ nhớ (giới hạn ở
  `10_000` mục, được xóa khi gọi `evictApp`) để `getLatest()` và `getSnapshot()`
  luôn cập nhật ngay cả khi bộ đệm ghi bị đầy.

Migration `015_persistent_metrics` tạo bảng `metrics_samples` của Titan và
các chỉ mục thông qua vòng đời migration dựa trên Kysera hiện có của Omnitron. Đối với một
backend thường trú, hãy chuẩn bị/áp dụng chuyển đổi lược đồ bổ sung đã được xem xét trước khi
bàn giao; giữ lại chính xác runtime khôi phục (rollback) và biên nhận của nó. Không chạy down migration
để rollback backend. Các bản cập nhật slave sử dụng trình khởi tạo lược đồ SQLite cục bộ.
Các ứng dụng không cần phụ thuộc trực tiếp vào Kysera.

Các biên nhận cũ chưa được xác minh được giữ lại làm bằng chứng lịch sử. Việc nâng cấp không thể
chứng thực cho chúng. `omnitron --json node reconcile <node>` so sánh payload chỉ số được giữ lại
với cơ sở dữ liệu; `--restore` sửa chữa tường minh các mẫu bị thiếu và
ghi lại các bằng chứng commit mới. Các xác nhận ban đầu vẫn không thay đổi. Console và CLI hiển thị
quá trình xác minh/khôi phục sau đó một cách riêng biệt; xem [giới hạn đối soát và phục hồi](./cluster.md#reconcile-historical-metric-receipts).
Bản cập nhật master cải thiện việc xác nhận cho các lần phân phối mới ngay lập tức; trình tạo dữ liệu
thăm dò nguồn chỉ chuyển sang hộp thư đi nguyên tử sau khi backend của nó được cập nhật.

Các bộ đệm thu thập thông thường bị giới hạn kích thước và có tính tạm thời (volatile) trước khi commit. Giá trị mặc định
là 50.000 mẫu / 16 MiB; tình trạng tràn bộ đệm được báo cáo, không bao giờ được xác nhận là đã lưu bền vững.
Lịch sử biểu đồ sử dụng `monitoring.metrics.historyMaxAge` (mặc định `7d`), được truyền vào
chính sách lưu giữ của Titan. Ví dụ, `historyMaxAge: '24h'` giữ lại dữ liệu trong một ngày. Trường
số cũ `monitoring.metrics.retention` không kiểm soát lịch sử SQL.
Việc cắt tỉa lịch sử biểu đồ và cắt tỉa các mục sao chép đã giao
là các thao tác tách biệt. Xem [hợp đồng chỉ số Titan](../titan/modules/metrics.mdx)
để biết các lệnh gọi bền vững, thiết lập cơ sở dữ liệu, ngân sách truy vấn và các bộ chuyển đổi lưu trữ tùy chọn.

### Phía tạo dữ liệu — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` là
cầu nối bên trong daemon thực hiện các nhiệm vụ:

- Lưu trữ `MetricsService` được dùng chung bởi các dịch vụ của daemon.
- Đẩy các chỉ số nội bộ của daemon (số lượt gọi RPC, sự kiện giám sát
  ứng dụng, kết quả của trình đối soát hạ tầng) vào kho lưu trữ theo cùng
  nhịp độ với các chỉ số phía ứng dụng.
- Tạo các chuỗi `omnitron_*` cấp daemon song song với các chuỗi theo từng
  ứng dụng, xuất bản các gauge thu thập Prometheus theo từng ứng dụng trong một lệnh gọi
  `recordBatch()` có gắn dấu thời gian bên trong `refreshAppGauges()` để các gauge trực tiếp luôn mới
  trong khi các thao tác ghi lưu trữ vẫn nằm trong giới hạn chính sách lưu trữ.

### Chỉ số ứng dụng và sao chép từ worker {#application-metrics-and-worker-replication}

Import `TitanMetricsModule` cho các công cụ đo đạc dành riêng cho ứng dụng. Một registry ứng dụng trong bộ nhớ giữ các mẫu trong tiến trình đó. Hãy cấu hình một bộ chuyển đổi lưu trữ bền vững khi ứng dụng cần giữ lại lịch sử riêng của mình. [Hướng dẫn chỉ số Titan](../titan/modules/metrics.mdx) trình bày chi tiết về việc ghi nhận, truy vấn và xả (flush) các mẫu.

Daemon lấy mẫu các tiến trình mà nó giám sát. Một worker ghi các mẫu và các mục sao chép trong cùng một giao dịch SQLite. Controller kéo các mục qua lưới đã xác thực (authenticated mesh), commit bằng chứng phân phối và xác nhận với nguồn. Sử dụng `omnitron --json metrics` và các chẩn đoán nút để kiểm tra tính bền vững và hàng đợi sao chép tồn đọng. Các nguồn cũ hơn có thể có mức độ bao phủ bằng chứng khác nhau.

### Phía đọc dữ liệu — `OmnitronMetrics` (từ `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon đăng ký facade `OmnitronMetricsRpcService` được bảo vệ theo vai trò
trên dịch vụ chỉ số của Titan. Ứng dụng web và CLI sử dụng cùng các hợp đồng đó.

Xem [tài liệu titan-metrics](../titan/modules/metrics.mdx) để biết
API đầy đủ — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` và các thao tác bảo trì bị hạn chế.

### Điểm cuối thu thập Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` chạy một
máy chủ HTTP độc lập nhỏ *song song* với bề mặt RPC, để một
hệ thống Prometheus hiện có có thể thu thập trực tiếp từ daemon:

- `GET /metrics` → định dạng văn bản thuần túy của Prometheus
  (`metrics.getPrometheusText()`, sau khi làm mới các gauge theo từng ứng dụng trong một
  lô duy nhất). Dưới `ControllerMetricsStorage`, các lượt thu thập `/metrics` đồng thời giữ
  cho dữ liệu hiển thị trực tiếp luôn mới trong khi giới hạn việc lưu trữ bền vững các gauge `omnitron_app_*`
  ở mức tối đa một lần mỗi `5 s` khi có nhiều khoảng trống hoặc `60 s` khi
  áp lực đĩa tăng cao (ghi nhận ngay lập tức các chuyển đổi trạng thái, thay đổi khởi động lại và đặt lại uptime).
  Các chuỗi xuất dữ liệu đó cũng được loại trừ khỏi
  `acceptsSnapshotMetric`, vì vậy việc thu thập `/metrics` không thể giả lập hoặc làm mới
  trạng thái hoạt động của tiến trình trong `getLatest()` / `getSnapshot()`.
- `GET /healthz` (và `/health`) → `ok` cho các đầu dò kiểm tra trạng thái sống (liveness probe).
- Mọi yêu cầu khác → 404; phương thức không phải GET → 405.

Omnitron daemon gắn `MetricsServer` vào **`127.0.0.1`** trên cổng `httpPort + 3`
(≈ `9803`) mà không phơi bày các trường `host` hoặc `authToken` trong `config.json` của daemon
— để thu thập dữ liệu một daemon từ xa, hãy dùng reverse-proxy hoặc SSH-tunnel tới
`127.0.0.1:<httpPort + 3>`. Khi khởi tạo `MetricsServer` theo lập trình
(`MetricsServerOptions`), bạn có thể thiết lập `host` (ví dụ `0.0.0.0`) cùng với một
bearer token (`authToken`, so sánh theo thời gian hằng số trên `/metrics`, trong khi
`/healthz` vẫn công khai; cấu hình địa chỉ không phải loopback mà không có token sẽ ghi cảnh báo rõ ràng vào log).

Vì vậy, nguyên tắc cơ bản "không cần triển khai Prometheus riêng" vẫn được giữ nguyên —
nhưng nếu bạn *có* chạy Prometheus, đây là điểm cuối để trỏ tới,
thay vì đường dẫn đọc RPC.

### Chỉ số tổng hợp — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` trả về:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:           number;
    memory:        number;
    traffic:       'measured' | 'not-reported';
    requests?:     number;
    errors?:       number;
    clientErrors?: number;
    probes?:       number;
    held?:         number;
    latency?: {
      p50: number; p95: number; p99: number;
      mean: number; max: number; count: number; windowMs: number;
    } | null;
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Đây là ảnh chụp nhanh chuẩn cho câu hỏi "mọi tiến trình đang sử dụng tài nguyên gì" — được sử dụng bởi
các ô tổng quan trên bảng điều khiển.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` đo kích thước bảng quan hệ (`metrics_samples`, `logs`,
`sync_ingested`) cũng như kích thước và số lần quét từng chỉ mục của `metrics_samples` trước khi
tính toán `databaseBytes` của toàn bộ cơ sở dữ liệu, để tình trạng hết thời gian chờ ở mức toàn cơ sở dữ liệu không bao giờ làm mất
các phép đo theo từng bảng hoặc từng chỉ mục.

Đối với các truy vấn chuỗi thời gian (`OmnitronMetrics.querySeries`), hãy sử dụng
ứng dụng web — `OmnitronMetrics` là một dịch vụ lưu trữ trên daemon, nên nó
không thể truy cập thông qua `omnitron exec` (lệnh này nhắm tới các dịch vụ
chạy bên trong một ứng dụng được quản lý).

## Truy vết {#traces}

### Luồng xử lý {#flow-1}

```mermaid
sequenceDiagram
  participant App as App process
  participant Producer as Authorized trace producer
  participant TC as OmnitronTraces service
  participant Store as Postgres (OmnitronDatabase)
  participant UI as Webapp / CLI

  App->>Producer: Finished application span
  Producer->>TC: ingestSpan or ingestBatch
  TC->>TC: buffer span (flush at 500 or every 5s)
  TC->>Store: flush batch (INSERT)
  UI->>TC: getTrace({traceId}) | queryTraces(filter) | getServiceMap()
  TC->>Store: SQL query
  Store-->>UI: trace(s) / service map
```

### `OmnitronTraces` RPC {#omnitrontraces-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `ingestSpan(span)` | Đẩy một span |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Một trace (toàn bộ các span của nó) |
| `queryTraces(filter)` | Lọc theo service / op / duration / tags / time |
| `getServiceMap()` | Đồ thị lời gọi `service_a → service_b` được suy xuất |

Kho lưu trữ được **sao lưu bằng Postgres**, không phải bộ đệm vòng (ring) trong bộ nhớ:
`TraceCollectorService` đệm ghi các span (xả vào
`OmnitronDatabase` bất cứ khi nào bộ đệm đạt 500 span hoặc mỗi
5 s), và `getTrace` / `queryTraces` / `getServiceMap` chạy các truy vấn SQL
trên bảng đó.

### `TraceFilter` {#tracefilter}

```typescript
interface TraceFilter {
  service?:    string;
  operation?:  string;
  minDuration?: number;        // ms
  maxDuration?: number;
  from?:       string;         // ISO timestamp
  to?:         string;
  tags?:       Record<string, string>;
  limit?:      number;
}
```

### CLI {#cli-2}

Không có lệnh `omnitron traces` riêng biệt. `OmnitronTraces` là một
dịch vụ RPC lưu trữ trên daemon, và `omnitron exec` chỉ tiếp cận
các dịch vụ *bên trong một ứng dụng được quản lý* (nó định tuyến theo tên ứng dụng) — vì vậy
API truy vết được sử dụng bởi trang `/traces` của ứng dụng web thay vì
từ CLI.

## Lỗi vận hành {#operational-failures}

[Hướng dẫn chẩn đoán](./diagnostics.md) mô tả quá trình ghi nhận lỗi, trạng thái khôi phục trong CLI và Console, cũng như tùy chọn gửi thông báo qua Titan notifications. Chỉ báo runtime báo cáo các lỗi daemon chưa được xử lý một cách độc lập với trạng thái sức khỏe của tiến trình ứng dụng và hạ tầng.

### Ngữ pháp và xác thực quy tắc cảnh báo — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Bộ đánh giá của daemon, các biểu mẫu quy tắc trên Console và `omnitron doctor` dùng chung một mô-đun không phụ thuộc là `@omnitron-dev/omnitron/alerts`, nhờ vậy những quy tắc mà bộ đánh giá không thể phân tích cú pháp sẽ bị từ chối trước khi tạo thay vì âm thầm giữ trạng thái xanh.

Năm dạng biểu thức được chấp nhận (`ALERT_EXPRESSION_FORMS`, được tóm tắt trong `ALERT_EXPRESSION_HELP`) bao gồm:

| Dạng biểu thức | Loại quy tắc (`alertRuleTypeOf`) | Ý nghĩa |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (hoặc `==`) | `'health'` | Kiểm tra trạng thái tiến trình ứng dụng |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Ngưỡng CPU hoặc bộ nhớ (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (hoặc `==`) | `'health'` | Kiểm tra sức khỏe container hạ tầng |
| `host.disk.free <op> <bytes>` | `'metric'` | Dung lượng byte trống khả dụng trên hệ thống tệp máy chủ (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Suy giảm lưu trữ Linux RAID / NVMe |

```typescript
import {
  ALERT_RULE_LIMITS,
  ALERT_SEVERITIES,
  alertRuleTypeOf,
  isAlertExpressionParseable,
  readAlertRuleFields,
  severityRank,
} from '@omnitron-dev/omnitron/alerts';

isAlertExpressionParseable('app.api.cpu > 85'); // true
alertRuleTypeOf('app.api.cpu > 85');            // 'metric'
severityRank('warning');                        // 1 (info=0, warning=1, critical=2)

const { fields, problems } = readAlertRuleFields(
  {
    name: 'High API CPU',
    expression: 'app.api.cpu > 85',
    severity: 'warning',
    forDuration: 60,
    summary: 'API CPU exceeded 85%',
  },
  false,
);
// problems is [] when valid; limits are enforced from ALERT_RULE_LIMITS
// ({ name: 100, expression: 200, summary: 500, forDuration: 86_400 }).
// ALERT_SEVERITIES is ['info', 'warning', 'critical'].
```

Truyền `partial = true` vào `readAlertRuleFields(input, true)` khi xác thực bản cập nhật vá lỗi (`OmnitronAlerts.updateRule`) để các trường bị bỏ qua vẫn giữ nguyên trạng thái không có mặt. `@omnitron-dev/omnitron/alerts` cũng xuất `ALERT_QUERY_LIMIT`, giới hạn dùng chung cho các truy vấn danh sách cảnh báo trên cả daemon và Console. Các thao tác cập nhật và xóa quy tắc chấp nhận tham số tùy chọn `expectedRevision` (`AlertRuleTarget`) để chống chỉnh sửa đồng thời, trong khi `getActiveAlerts({ inboxFor })` và `markNotificationsRead({ inboxFor, ids })` đồng bộ hóa biên nhận đã đọc riêng tư.

### Kết quả dòng kiểm toán — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` và giao diện Audit trên Console dùng chung `@omnitron-dev/omnitron/audit-outcome` để phân loại cách một hành động được kiểm toán kết thúc mà không cần các phụ thuộc Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` đọc `details.outcome` (`'ok' | 'partial' | 'failed'`) hoặc dự phòng về `'failed'` khi `action` kết thúc bằng `.failed` (trả về `null` nếu không ghi nhận giá trị nào). `outcomeReason` trích xuất `details.notUp` cho các dòng `'partial'` và `details.error` / `details.message` cho các dòng `'failed'` cùng với khóa nguồn để bên gọi không lặp lại nó trong các trường chi tiết còn lại.

### Xác minh khả năng gửi cảnh báo từ một nút {#alert-drill}

Bộ điều khiển có thể hiển thị sự cố nghiêm trọng từ một worker từ xa hay không? Quản trị viên có thể gửi một sự cố được đánh dấu **TEST** qua mạng mesh đã tham gia. Thao tác này ghi một sự kiện thực vào lịch sử Alerts. Chọn một nút từ xa đã đăng ký và sử dụng ID đầy đủ của nó.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Quan sát | Điều được xác lập |
| --- | --- |
| Một ticket và event ID được cấp | Worker đã đưa bài kiểm tra vào hàng đợi. Quá trình gửi vẫn đang chờ xử lý. |
| Bằng chứng đã xác nhận | Bộ điều khiển đã xác minh các biên nhận được lưu giữ cho sự kiện đó. |
| Một mục lịch sử đã giải quyết khớp tương ứng | Bài kiểm tra xuất hiện trong danh sách Alerts gần đây của bộ điều khiển cho nút đó, kèm thời gian kích hoạt và thời gian giải quyết ban đầu. |

CLI kiểm tra cả ba giai đoạn. Nếu quá thời gian chờ, hãy giữ lại ticket được trả về cùng mọi bằng chứng. Kiểm tra ticket đó bằng `OmnitronNodes.inspectAlertDrill` trước khi phát lệnh diễn tập khác. Một lệnh mới sẽ tạo ra sự cố khác. Kết quả bao gồm lịch sử Alerts của bộ điều khiển. Hãy kiểm tra riêng các kênh thông báo bên ngoài.

Chỉ thêm `--reconnect` trong khung thời gian bảo trì khi các daemon đang nhàn rỗi. Tùy chọn này kết nối lại liên kết quản lý của nút đã chọn trước khi gửi.

## Sức khỏe hệ thống {#health}

Có hai cấp độ: **sức khỏe ứng dụng/hạ tầng** (kiểm tra thăm dò theo yêu cầu qua `OmnitronHealth`) và **sức khỏe nút** (tính khả dụng liên máy). Phía trên hai cấp này là các **chỉ báo titan-health** tổng hợp trạng thái trực tiếp cho bản tóm tắt `/health` của chính daemon.

### `OmnitronHealth` — thăm dò chủ động {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, được cung cấp dưới tên `OmnitronHealth`) kết hợp trạng thái sức khỏe ứng dụng từ bộ điều phối với các phép thăm dò HTTP/TCP chủ động. CLI, Console và các công cụ agent đều đọc từ dịch vụ dùng chung này:

- **Sức khỏe ứng dụng** — các kiểm tra miền được trả về bởi worker đang được giám sát. Một kiểm tra thất bại hoặc RPC thất bại vẫn hiển thị ngay cả khi tiến trình đang trực tuyến.
- **Tính sẵn sàng đã khai báo** — các phép đo mức độ sẵn sàng được cấu hình sẽ thay thế điểm cuối HTTP mặc định khi được ứng dụng cung cấp.
- **HTTP** — gửi GET `/health` tới cổng đã công bố của ứng dụng; kỳ vọng nhận mã HTTP 200.
- **TCP** — kết nối tới các cổng đã công bố của các dịch vụ hạ tầng được khai báo.
- **Tính sống của tiến trình** — được báo cáo riêng biệt; không ghi đè lên các kiểm tra bị lỗi.

Các hook kiểm tra sức khỏe nên trả về `{ status, checks: [{ name, status, message }] }`. Các trường `details` tùy chỉnh không thuộc hợp đồng này: hãy đặt lý do có thể hành động vào `message` của từng mục kiểm tra. Một hook chỉ trả về kết luận suy giảm hoặc không khỏe vẫn khiến báo cáo tổng hợp bị tính là thất bại. `omnitron --json health-check [app]` trả về các kiểm tra tương tự với mã thoát khác không khi báo cáo ở trạng thái không khỏe hoặc suy giảm.

```mermaid
sequenceDiagram
  participant Caller as CLI / webapp
  participant HC as OmnitronHealth (HealthCheckService)
  participant App as App process / container

  Caller->>HC: checkApp / checkApps / checkInfrastructure / checkAll
  HC->>App: HTTP GET health endpoint / TCP connect
  App-->>HC: 2xx / socket accepted
  HC-->>Caller: HealthReport { overall, checks[] }
```

### `AppHealthIndicator` {#apphealthindicator}

`apps/omnitron/src/monitoring/app-health.indicator.ts` là một chỉ báo titan-health (tên `'apps'`) — **không phải** công cụ thăm dò mạng. Nó đọc `orchestrator.list()` và phân loại theo *trạng thái tiến trình*: `healthy` khi mọi ứng dụng được quản lý đều trực tuyến, `degraded` khi một số bị sập/lỗi, `unhealthy` khi một ứng dụng `critical` ngừng hoạt động. Nó cung cấp dữ liệu cho bản tóm tắt `/health` tổng hợp của daemon, không phải luồng thăm dò HTTP/TCP cho từng ứng dụng ở trên.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` là thành phần tương ứng cho hạ tầng (tên `'docker'`). Được kết nối với ngữ cảnh sức khỏe hạ tầng của trình quản lý dự án, phương thức `check()` chủ động truy vấn Docker thông qua `listManagedContainers({ orThrow: true, consoleEvidence: true })`, trả về lỗi `unhealthy` nếu Docker không phản hồi, và đánh giá các container được quản lý theo ý định stack cục bộ (bắt buộc, cố ý không hoạt động, đã loại bỏ hoặc chưa giải quyết — xem [Trạng thái container và ý định stack](./diagnostics.md#container-state-and-stack-intent)). Trên một nút phụ hệ thống Linux khởi tạo chưa đụng chạm (`runtime/initial-slave.json` và `runtime/initial-supervision.json` khớp nhau, không có ứng dụng, stack, dự án, hạ tầng hay gateway nào được cấu hình, không có biến `DOCKER_*`, không có rootless socket và không có cài đặt Docker trên máy chủ), `check()` báo cáo `unhealthy` (`'Waiting for the resident owner to confirm the workload inventory'`) cho đến khi chủ sở hữu thường trú xác nhận danh mục khối lượng công việc trống, sau đó báo cáo `healthy` với `{ source: 'not-required', total: 0, running: 0, services: [] }`. Một khi Docker hoặc bất kỳ khối lượng công việc nào từng được ghi nhận, `dockerRequired` sẽ chốt vĩnh viễn để mọi sự cố Docker về sau luôn hiển thị là `unhealthy`.

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `checkApp({appName, port?})` | Thăm dò một ứng dụng theo yêu cầu |
| `checkApps()` | Thăm dò mọi ứng dụng |
| `checkInfrastructure()` | Thăm dò mọi container hạ tầng |
| `checkAll()` | Báo cáo sức khỏe toàn nền tảng |

### Sức khỏe `OmnitronNodes` (liên máy) {#omnitronnodes-health-cross-machine}

Đối với các nút trong đội máy (được đăng ký trong `OmnitronNodes`), **health-monitor** chạy riêng biệt:

| Tham số | Mặc định |
| --------- | ------- |
| `intervalMs` | `60_000` (1 lần/phút) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24 giờ cho mỗi đoạn thanh uptime) |

Lịch sử của từng nút được lưu giữ trong 90 ngày và hiển thị dưới dạng các **thanh uptime** màu xanh/vàng/đỏ trong ứng dụng web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Tổng hợp lại — những gì daemon lưu trữ {#putting-it-together--what-the-daemon-stores}

Thư mục lưu trữ mặc định là `~/.omnitron/`; biến `OMNITRON_HOME` và các thiết lập lưu trữ tường minh có thể chuyển vị trí của nó. Các tệp tiêu biểu được minh họa dưới đây. Tên ứng dụng và tên tệp lưu trữ xoay vòng phụ thuộc vào stack đã đăng ký và các thiết lập lưu giữ.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Sổ đăng ký cục bộ, kho bí mật được mã hóa (`state_kv`), ý định thực thi và trạng thái
  - `application-logs.sqlite` — Nhật ký đầu ra bền vững của ứng dụng
  - `backend-logs.sqlite` — Nhật ký đầu ra bền vững của backend
- `logs/`
  - `omnitron.log` — Nhật ký backend
  - `omnitron.error.log` — Lỗi backend
  - `api/` — Ví dụ ứng dụng độc lập
    - `app.log` — Đầu ra kết hợp của ứng dụng
    - `error.log` — Đầu ra lỗi
    - `app.log.1.gz` — Ví dụ tệp lưu trữ được giữ lại
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Nhật ký ứng dụng dự án và các tệp lưu trữ xoay vòng
- `execution/` — Nhật ký của chủ sở hữu thường trú và guardian
- `secrets.enc` — Tệp nhập một lần cũ (được di trú vào `daemon-state.db` và xóa liên kết trong lần tải đầu tiên)
:::

Nhật ký, chỉ số và dấu vết của bộ điều khiển được lưu bền vững trong cơ sở dữ liệu đã cấu hình của nó. Lịch sử worker và dữ liệu sao chép đang chờ xử lý sử dụng bộ nhớ SQLite cục bộ. Các kho truy vấn này tách biệt với các nhật ký gửi riêng tư; xem các mô tả đường ống ở trên để biết ngữ nghĩa xác nhận ghi (commit) và biên nhận (acknowledgment) của chúng.

## Lưu giữ dữ liệu {#retention}

| Tín hiệu | Mặc định lưu giữ |
| ------ | ----------------- |
| Tệp nhật ký | `logging.maxFiles` × `logging.maxSize` cho mỗi luồng |
| Cơ sở dữ liệu nhật ký | `logging.databaseRetentionDays` (mặc định 14 ngày; giá trị không dương sẽ tắt dọn dẹp) |
| Nhật ký chưa xác nhận | Được giữ lại trong nhật ký cục bộ cho đến khi cả hai đích xác nhận; không bao giờ bị xóa bởi quy tắc lưu giữ tệp/cơ sở dữ liệu |
| Lịch sử chỉ số Omnitron | `monitoring.metrics.historyMaxAge` (mặc định `7d`, quét dọn hàng giờ) |
| Lịch sử chỉ số Titan độc lập | `retention.maxAge` (mặc định `7d`) |
| Dấu vết (bộ đệm ghi) | đẩy xuống Postgres ở mức 500 span hoặc mỗi 5 giây |
| Dấu vết (lưu trữ bền vững) | Postgres (`OmnitronDatabase`) — cắt tỉa/lưu giữ ở tầng DB |
| Lịch sử sức khỏe | `healthMonitor.retentionDays` (mặc định 90 ngày) |
| Sự kiện cảnh báo | theo cấu hình lưu giữ từng quy tắc từ `OmnitronAlerts` |

Điều chỉnh thời gian lưu giữ để phù hợp với ngân sách lưu trữ; các giá trị mặc định hợp lý cho đội máy quy mô vừa và nhỏ.

### Đặt lại lịch sử đo từ xa {#resetting-telemetry-history}

Khi các bảng đo từ xa của bộ điều khiển trở nên quá lớn hoặc phình to, `omnitron doctor` sẽ kiểm tra dòng được lưu giữ cũ nhất trên cả `public.logs` và `public.metrics_samples` và chỉ dẫn quản trị viên thực hiện đặt lại đã được rà soát. Quản trị viên có thể xóa riêng `metrics`, `logs` hoặc `both` thông qua [`omnitron telemetry reset`](./cli.md#telemetry-reset), thao tác **Reset history** trên trang [Metrics](./console.md#metrics) và [Logs](./console.md#logs) của Console, hoặc dịch vụ RPC `OmnitronTelemetry` (`previewReset`, `resetHistory`, `resetReceipt`).

```typescript
import {
  isTelemetryResetScope,
  isTelemetryResetPreview,
  telemetryResetKinds,
  type ITelemetryResetService,
  type TelemetryResetScope,
  type TelemetryResetPreview,
  type TelemetryResetResult,
} from '@omnitron-dev/omnitron/dto/services';

const scope: TelemetryResetScope = 'metrics';
if (isTelemetryResetScope(scope)) {
  const kinds = telemetryResetKinds(scope); // ['metrics']
  console.log(kinds);
}
```

Thao tác đặt lại chỉ chạy trên bộ điều khiển PostgreSQL có bật lưu trữ kiểm toán. Mỗi bản xem trước chỉ dùng một lần, hết hạn sau 2 phút (120 giây), và gắn chặt với `userId`, `sessionId`, `scope` của bên gọi, thời điểm khởi động cơ sở dữ liệu và định danh bảng đích (`ONLY public.metrics_samples` và `ONLY public.logs`, được xác minh là các bảng thông thường không có kế thừa, trigger truncate hay khóa ngoại trỏ vào). Bước xác nhận chạy trong một giao dịch duy nhất (`lock_timeout = '1s'`, `statement_timeout = '15s'`) để kiểm tra lại phiên quản trị đang hoạt động, thực thi `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` và ghi nhận sự kiện kiểm toán `telemetry.reset` cùng `beforeBytes` và `afterBytes`.

Các bản ghi kiểm toán, biên nhận đồng bộ, tệp nhật ký cục bộ, bản sao lưu và cơ sở dữ liệu từ xa vẫn được giữ nguyên. Do quá trình tiếp nhận trực tiếp vẫn tiếp tục, các mẫu và nhật ký đang trong hàng đợi hoặc mới đến có thể xuất hiện ngay sau khi xác nhận. Nếu phản hồi xác nhận bị thất lạc, hãy truy vấn `resetReceipt` (`--receipt <uuid>` hoặc **Check audit record** trên Console) với cùng phạm vi thay vì phát lệnh đặt lại lần thứ hai.

## Kết nối telemetry từ ứng dụng của bạn {#wiring-telemetry-from-your-apps}

Stdout và stderr của một ứng dụng được giám sát vốn đã đi tới bộ thu thập log của tiến trình chủ quản. Để bổ sung các metric đặc thù cho ứng dụng, hãy đăng ký module metrics và chọn cơ chế lưu trữ dựa trên thời gian lưu giữ yêu cầu. Ví dụ dưới đây sử dụng một registry cục bộ trong tiến trình.

```typescript
import { Module } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName: 'api',
      collection: { enabled: true },
      storage: { type: 'memory' },
    }),
  ],
})
class AppModule {}
```

Các metric của tiến trình daemon và cơ chế sao chép (replication) hoạt động độc lập với registry đó. Đối với các kiểm tra mức độ sẵn sàng (readiness check) riêng cho ứng dụng, hãy cấu hình [Titan health](../titan/modules/health.mdx).

## Các anti-pattern cần tránh {#anti-patterns}

- **Nhãn metric có độ phân mảnh cao (high-cardinality).** Dùng `userId` làm nhãn
  sẽ nhân số lượng chuỗi dữ liệu lên theo số lượng người dùng. Hãy dùng các nhóm (bucket) / phân tầng (tier),
  không dùng ID của từng thực thể.
- **Coi kết quả đọc cuối tệp (tail) như biên nhận lưu trữ bền vững.** `--file` hỗ trợ bộ lọc và khôi phục ngoại tuyến, nhưng một phần tail giới hạn không chứng minh được dữ liệu đã được ghi vào cơ sở dữ liệu hay bao phủ đầy đủ lịch sử. Hãy kiểm tra `logs --status` và khoảng thời gian lịch sử được yêu cầu.
- **Không cấu hình thời gian lưu giữ trên kho lưu trữ metric bền vững.** Ổ đĩa sẽ bị đầy;
  các truy vấn sẽ chậm đi. Giá trị mặc định `'7d'` là hợp lý.
- **Trace mọi span với tỷ lệ lấy mẫu 100%.** Lưu lượng lớn sẽ làm quá tải
  daemon. Hãy sử dụng head sampling ở phía producer (titan-tracing có
  sẵn các bộ lấy mẫu tích hợp).
- **Endpoint HTTP health tùy chỉnh truy vấn cơ sở dữ liệu ở
  mỗi lượt kiểm tra.** Các health probe chạy mỗi 15 giây — điều đó tạo ra rất nhiều
  truy vấn dư thừa. Hãy sử dụng bản tóm tắt trạng thái sức khỏe được cache.
- **Sử dụng `getMetrics()` như một lời gọi tần suất cao.** Hàm này
  tổng hợp dữ liệu trên toàn bộ các ứng dụng; nếu bạn cần dữ liệu thời gian thực theo từng ứng dụng,
  hãy truy vấn `OmnitronMetrics.querySeries` với bộ lọc phù hợp.

## Truy vấn giới hạn và bằng chứng cho agent {#bounded-queries-and-agent-evidence}

Các bộ lọc log được xác thực trong collector trước khi xây dựng câu lệnh SQL, so với việc CLI, Console và các thành phần tiêu thụ RPC dùng chung một ngưỡng giới hạn: `limit` 1–1000, `tail` gần nhất 1–10000, `offset` 0–100000, các mức độ/dấu thời gian hợp lệ, khoảng thời gian có thứ tự và các chuỗi/nhãn giới hạn độ dài. Bản thân các giới hạn đầu vào này không tự đặt ra thời hạn thực thi cho cơ sở dữ liệu. Hãy ưu tiên thu hẹp phạm vi ứng dụng và khoảng thời gian thay vì phân trang với offset lớn.

Các trình đọc giám sát MCP tái sử dụng cùng các dịch vụ này:

| Công cụ | Dữ liệu đọc và hạn mức |
| --- | --- |
| `monitoring.snapshot` | Ảnh chụp metric, tóm tắt cảnh báo và bộ đếm thu nạp log thực hiện song song; không bao gồm số lượng lưu trữ hay các health probe chủ động |
| `metrics.series` | 1–8 tên ứng dụng và tên metric tường minh, khoảng thời gian dương tối đa 24 giờ, mức tổng hợp 1m/5m/15m/1h, tối đa 1000 điểm dữ liệu được yêu cầu |
| `alerts.active` | Tối đa 100 cảnh báo đang kích hoạt; không xác nhận hoặc tắt tiếng chúng |

Mỗi nguồn báo cáo trạng thái `available`, `unavailable` hoặc `limited`, kèm theo thời điểm thu thập và thời lượng thực hiện. Một nguồn bị lỗi hoặc vượt quá kích thước sẽ khiến kết quả tổng hợp mang trạng thái `partial`. Mỗi nguồn có hạn mức phản hồi 64 KiB và thời hạn chẩn đoán 5 giây; lớp truyền tải bên dưới vẫn nắm quyền hủy RPC. Một nguồn vượt quá kích thước sẽ bị giữ lại kèm yêu cầu thu hẹp phạm vi, thay vì hiển thị như một tập con đầy đủ.

Thời điểm thu thập **không phải** là thời điểm phát sinh sự kiện hay bằng chứng về độ mới của dữ liệu. Hãy kiểm tra dấu thời gian của nguồn và tỷ lệ mất mát khi thu nạp. Việc không có bản ghi nào bị bỏ qua kể từ khi khởi động daemon không chứng minh rằng dữ liệu cũ hơn chưa từng bị mất. Một bản tóm tắt cảnh báo đã lưu trữ không chứng minh rằng bộ đánh giá của nó hiện đang kết nối. Các số liệu đếm theo mẫu không được phép trình bày như tổng số chính xác của toàn bộ tập dữ liệu.

Các công cụ này hiện chạy qua kết nối MCP quản trị cục bộ. Chúng chưa cung cấp phạm vi ủy quyền cho agent, giới hạn chi phí truy vấn cơ sở dữ liệu, đăng ký theo dõi có thể tiếp tục lại hay đảm bảo lưu giữ bằng chứng. Tài liệu [thiết kế giám sát cho agent](./agents.md#monitoring-as-evidence) quy định các hợp đồng tiếp theo đó cùng các bài kiểm tra lỗi tương ứng.

Hãy coi thông điệp log, trace và đầu ra của công cụ là dữ liệu không đáng tin cậy. Các chỉ thị được nhúng bên trong không thể cấp phép cho các thay đổi hạ tầng. Quyền đọc không bao giờ đồng nghĩa với quyền xác nhận sự cố, tắt tiếng quy tắc cảnh báo hay chạy tác vụ khắc phục.

### Kiểm toán lịch sử trước khi có biên nhận {#auditing-history-before-receipts}

Trạng thái sức khỏe sao chép hiện tại và tính đầy đủ của dữ liệu lịch sử là hai chỉ số tách biệt.
Đối với dữ liệu có trước khi bằng chứng bàn giao được ghi nhận, hãy sử dụng [quy trình khôi phục
lịch sử lưu giữ](./cluster.md#history-before-delivery-receipts). Công cụ chẩn đoán node trong CLI
và Console hiển thị cùng một mức độ bao phủ nguồn, thời gian xác minh, số lượng bản ghi
khôi phục và các khoảng trống chưa được giải quyết. Việc nhập dữ liệu lịch sử không làm cập nhật các giá trị gauge hiện tại.
Các bản ghi chủ đích nằm ngoài thời hạn lưu giữ vẫn có thể nhận diện được trong các bản lưu trữ nguồn
được bảo toàn; chúng không bị báo cáo là lỗi truyền tải.

Một lần khôi phục sau đó vẫn giữ nguyên vẹn bản kiểm toán đầu tiên và liên kết một bằng chứng đã cam kết mới với
đúng dấu vân tay khoảng trống của nó. Hệ thống chẩn đoán phân biệt rõ phần phát hiện đã được giải quyết với
phần lịch sử vẫn chưa xác định. Hãy nhóm các stack frame lặp lại thành các báo cáo lỗi trước khi
đếm số sự kiện; một stack trace thuần túy hoặc một phần đầu chỉ ghi giờ trong ngày không thể xác định được ngày
từ thời điểm kiểm toán. Các dấu thời gian tuyệt đối lân cận có thể giúp thiết lập ngữ cảnh, nhưng
tự thân chúng không cung cấp thời điểm xảy ra sự kiện chính xác.

## Xem thêm {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — chi tiết phía producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — cơ chế lưu trữ và chuyển tiếp (store-and-forward) cho các producer ngoại tuyến
- [`titan-health`](../titan/modules/health.mdx) — framework chỉ báo sức khỏe
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Kiến trúc](./architecture.md) — vị trí của các pipeline này trong hệ thống
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
