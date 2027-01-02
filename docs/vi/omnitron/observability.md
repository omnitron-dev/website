---
sidebar_position: 10
id: "vi/omnitron/observability"
slug: "/vi/docs/omnitron/observability"
title: "Khả năng quan sát"
description: "Cách nhật ký, chỉ số, dấu vết và trạng thái sức khỏe luân chuyển qua Omnitron."
locale: "vi"
canonicalId: "omnitron/observability"
canonicalSha256: "6dfb73d10cad112c"
---

# Khả năng quan sát {#observability}

Các ứng dụng được giám sát có thể phát ra nhật ký, chỉ số, dấu vết và tín hiệu sức khỏe thông qua Titan và Omnitron. Các tín hiệu khả dụng phụ thuộc vào các module ứng dụng, mã đo đạc (instrumentation) và bộ lưu trữ được cấu hình. Một daemon đang chạy không đồng nghĩa với việc đã đo đạc đầy đủ. Cấu hình cơ bản không yêu cầu triển khai riêng Prometheus, Loki hay Tempo.

Trang này mô tả các đường ống đó từ đầu đến cuối để bạn biết cần
điều chỉnh tham số nào và kiểm tra bộ lưu trữ nào khi có sự cố
xảy ra.

Đã xác minh dựa trên `apps/omnitron/src/{observability,monitoring,services}/`.

## Bốn đường ống tín hiệu {#the-four-pipelines}

| Tín hiệu | Thành phần sở hữu | Lưu trữ | Giao diện truy cập |
| ------ | ----- | ------- | -------- |
| **Nhật ký** | Thu thập bởi Titan PM + `LogManager` + `LogCollectorService` | Nhật ký giao nhận SQLite riêng tư; tệp theo từng ứng dụng; bảng `logs` trong PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Chỉ số** | `MetricsBridge`, bộ lưu trữ Titan và `OmnitronSync` | PostgreSQL trên controller, lịch sử SQLite và outbox trên worker | CLI và Console truy vấn `OmnitronMetrics` |
| **Dấu vết** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), có bộ đệm ghi | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Sức khỏe** | `OmnitronHealth` (kiểm tra ứng dụng/hạ tầng) + bộ giám sát sức khỏe `OmnitronNodes` (cụm máy) | cửa sổ trượt trong state-store / lịch sử nút | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Nhật ký {#logs}

### Thu thập, lưu trữ bền vững và phát lại {#capture-persistence-and-replay}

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

Titan PM cài đặt cơ chế thu thập đầu ra trước khi đạt trạng thái sẵn sàng, bao gồm cả các worker được thay thế bởi một pool. Một trình đọc UTF-8 xử lý từng pipe từ lúc khởi tạo tiến trình cho đến EOF. Quá trình khởi tạo thất bại không cần phải có `WorkerHandle` tồn tại trước khi đầu ra đến được bộ lưu trữ. Stdout và stderr từ các thực thể tiến trình khác nhau được gom riêng biệt. Cùng một bản ghi chuẩn hóa sẽ cung cấp dữ liệu cho tệp, cơ sở dữ liệu và cơ chế sao chép.

Các tệp giao nhận cục bộ là `data/application-logs.sqlite` và `data/backend-logs.sqlite` nằm trong thư mục lưu trữ Omnitron đã cấu hình. Chúng sử dụng SQLite WAL với `synchronous=FULL` và quyền truy cập riêng tư. Các thông điệp đang chờ xử lý và các bản ghi đã hoàn tất vẫn tồn tại sau khi thay thế tiến trình. Không áp dụng cơ chế loại bỏ bản ghi cũ nhất trước cho các nhật ký chưa được xác nhận. Quá trình phục hồi kiểm tra định danh khởi động máy chủ và thời điểm bắt đầu tiến trình của trình ghi, không chỉ kiểm tra PID. Nó định kỳ kiểm tra lại các bản ghi chưa hoàn thành, nhờ đó một backend trước đó bị dừng sau khi bàn giao sẽ không khiến chúng bị mắc kẹt cho đến lần khởi động lại tiếp theo. Nếu không thể xác minh vòng đời của trình ghi ban đầu, các byte đó sẽ giữ trạng thái đang chờ kèm theo chẩn đoán rõ ràng; chúng không được chốt hoàn tất trong khi trình ghi vẫn có thể đang lắp ghép chúng. Trên macOS, tất cả trình đọc tiến trình sử dụng UUID phiên khởi động và dấu thời gian tạo được thu thập tường minh theo múi giờ UTC. Các dấu thời gian cũ không lưu giữ múi giờ của chúng: sự thay đổi cách hiển thị hoặc định danh pha trộn giữa dạng cũ và UTC không chứng minh được rằng trình ghi đã thoát. Các byte chưa hoàn thành của nó vẫn ở trạng thái đang chờ cho đến khi quan sát thấy tiến trình kết thúc thực sự hoặc sự thay đổi phiên khởi động máy chủ đã được xác minh. Nếu bộ thu thập không thể ghi nhật ký giao nhận của mình, pipe sẽ bị tạm dừng và cùng khung dữ liệu đó sẽ được thử lại. Hãy giám sát dung lượng lưu trữ khả dụng: áp lực ngược (backpressure) cuối cùng có thể chặn một ứng dụng tiếp tục ghi vào một pipe đã đầy.

Phản hồi từ cơ sở dữ liệu chỉ được xác nhận sau khi transaction bao bọc nó commit thành công. Xác nhận trên PostgreSQL yêu cầu `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` và một bảng `logs` có ghi WAL (logged). SQLite bền vững yêu cầu WAL với `FULL`/`EXTRA`, hoặc rollback journal trên đĩa với `EXTRA`. Các hàng cục bộ của một slave và outbox sao chép dùng chung một transaction. Các lần thử lại giữ nguyên ID gốc; nội dung xung đột dưới một ID đã tồn tại sẽ được giữ lại và báo cáo, không bao giờ bị ghi đè.

Các lỗi cơ sở dữ liệu và outbox sử dụng bộ định dạng chẩn đoán giới hạn độ dài của Titan, bao gồm cả các lỗi kết nối nền tảng của một `AggregateError` có thông điệp rỗng. Các dạng thông tin xác thực phổ biến đều được che giấu (redact). Việc xác nhận thất bại sẽ từ chối lượt xả dữ liệu hiện tại và giữ lại chính các bản ghi đó để thử lại sau; nó không lặp lại ngay lập tức trong quá trình xác nhận của thành phần sở hữu hoặc khi tắt hệ thống. Trạng thái nạp dữ liệu trên CLI và Console sử dụng cùng dữ liệu đọc và hiển thị riêng rẽ các lỗi nạp dữ liệu, lỗi nhật ký giao nhận cục bộ và lỗi nhật ký giao nhận của thành phần sở hữu. Một lỗi rỗng được báo cáo bởi backend cũ hơn vẫn được tính là thất bại, kèm theo thông báo rõ ràng rằng chi tiết lỗi không khả dụng.

Cơ chế ghi ra tệp (file projection) có xác nhận riêng. Trước khi nối thêm dữ liệu, nhật ký giao nhận ghi lại định danh tệp và offset ban đầu. Sau sự cố sập hệ thống, các byte hoàn chỉnh khớp nhau được chấp nhận một lần; phần nối thêm bị dở dang đã được chứng minh sẽ được phát lại từ offset đó. Các byte không liên quan hoặc đã bị thay thế sẽ gây ra chẩn đoán và được giữ nguyên vẹn. Việc xoay vòng và nén tệp được tuần tự hóa cùng với thao tác nối thêm. Chính sách lưu giữ tệp có thể xóa các tệp lưu trữ lịch sử đã được xác nhận theo `maxSize`/`maxFiles`; nó không loại bỏ các bản ghi giao nhận đang chờ xử lý.

### Thời gian và thông điệp nhiều dòng {#time-and-multiline-messages}

- Một thông điệp có cấu trúc giữ nguyên dấu thời gian được cung cấp. PostgreSQL lưu trữ đến mức micro giây; dấu thời gian gốc cũng được bảo toàn trong siêu dữ liệu thu thập. Việc sắp xếp thứ tự không bao giờ tự tạo ra phần giây lẻ. Số thứ tự thu thập và các ID ổn định tách biệt với thời gian sự kiện.
- Các thông điệp không có cấu trúc mang thời gian lần đọc đầu tiên từ pipe của tiến trình cha. Đó là thời gian thu thập, không phải bằng chứng về thời điểm tiến trình con tạo ra văn bản. Chi tiết bản ghi phân biệt thời gian dạng `reported`, `captured`, `inferred` hoặc dạng cũ `observed`.
- Các dòng JSON định nghĩa ranh giới tường minh. Các dòng tiếp nối thụt lề và stderr không cấu trúc liên tiếp được ghép lại theo từng tiến trình/luồng cho đến ranh giới có cấu trúc tiếp theo hoặc sau 100 ms không có dữ liệu. Đầu ra văn bản thuần túy tùy ý không có giao thức ranh giới thông điệp phổ quát; hãy sử dụng JSON có cấu trúc phân tách bằng xuống dòng để có ranh giới chính xác do ứng dụng định nghĩa.
- Một bản ghi nhiều dòng đang chờ xử lý được ghi vào nhật ký giao nhận trước khi được coi là đã chấp nhận. Nếu thành phần sở hữu bị ngắt quãng, các byte đó vẫn có thể khôi phục được. Các dòng vật lý vượt quá 256 KiB sử dụng các phân mảnh liên kết; các bản ghi nhiều dòng quá khổ giữ lại một tham chiếu tiếp nối. Ranh giới phân mảnh là siêu dữ liệu tường minh, không phải văn bản bị loại bỏ.
- Các tiêu đề định dạng đẹp chỉ có giờ trong ngày đòi hỏi phải suy luận ngày. Đầu ra lịch sử không có ngày tháng vẫn giữ nguyên tính bất định; bản cài đặt này không tự ý bịa đặt ngược dấu thời gian cho các tệp cũ.

### Tệp nhật ký và lỗi khởi động {#files-and-startup-failures}

Các ứng dụng độc lập ghi vào `logs/{app}/app.log`; các ứng dụng thuộc dự án ghi vào `projects/{project}/{stack}/logs/{app}/app.log`. Các bản ghi lỗi (error) và nghiêm trọng (fatal) cũng được ghi vào `error.log`. Các tệp JSON bao gồm siêu dữ liệu thu thập `_omnitron`. Daemon ghi vào `logs/omnitron.log`. Các giá trị mặc định vẫn là `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; phần ghi đè cho từng ứng dụng sử dụng `observability.logging`.

Các bộ bảo vệ điểm vào native (native entry guards) bao phủ quá trình import và khởi tạo trước khi Titan khả dụng. Chúng báo cáo đồng bộ một lỗi có cấu trúc kèm thời gian UTC, ID, thành phần và stack trace ra stderr, đồng thời lưu giữ một tệp nguồn riêng tư dưới `$OMNITRON_HOME/data/startup-failures`. Backend hoạt động tiếp theo sẽ nhập các tệp đó thông qua nhật ký giao nhận bền vững của nó với một điểm kiểm tra nhập nguyên tử. Việc khởi động lặp lại không làm trùng lặp hàng dữ liệu. Hãy giữ lại các tệp nguồn này làm bằng chứng; lỗi bộ lưu trữ vẫn có thể khiến stderr trở thành đích lưu khả dụng cuối cùng.

Phần đuôi trong bộ nhớ chỉ là một khung nhìn tiện ích có giới hạn. Lịch sử cơ sở dữ liệu, dữ liệu giao nhận bền vững đang chờ xử lý và các tệp đã xoay vòng có thời gian lưu giữ và tính khả dụng khác nhau; một cửa sổ trực tiếp đầy không phải là bằng chứng cho thấy không còn bản ghi nào khác tồn tại.

Quá trình ghi ra tệp trong `LogManager.dispose()` có ngân sách thời gian mặc định là năm giây,
có thể cấu hình thông qua `LogManagerConfig.shutdownProjectionTimeoutMs`. Một bản ghi đang xử lý dở
sẽ hoàn tất trước khi nhật ký giao nhận đóng lại; bản ghi tiếp theo sẽ bị hoãn lại khi
hết ngân sách thời gian. Cơ chế này giới hạn việc xả tồn đọng, chứ không phải một lời gọi I/O hệ điều hành
bị treo. Các bản ghi bị hoãn và ý định nối thêm vẫn nằm trong SQLite và được phát lại sau
lần khởi động tiếp theo với cùng ID và offset. Các trình gọi giải phóng đồng thời cùng chờ đợi
cùng một quá trình hoàn tất đó. Điều này ngăn một lượng tồn đọng lớn ở tệp dẫn xuất giữ
chân biên nhận tắt máy của thành phần sở hữu vô thời hạn; nó không hủy bỏ hay xác nhận các bản ghi
chưa được ghi. Một lời gọi `flush()` tường minh bên ngoài quá trình giải phóng vẫn chờ đợi quá trình ghi ra tệp hoàn tất.

### Nhật ký của owner và supervisor {#owner-and-supervisor-journals}

Execution owner thường trú vẫn nắm quyền quản lý các worker pool ngay cả khi backend được thay thế. Stdout có cấu trúc của nó bao gồm các lý do thay thế worker (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) và các sự kiện thoát tiến trình. Nếu chỉ giữ lại stderr, bạn sẽ mất những sự kiện này, bao gồm cả các lỗi do JSON logger phát ra.

Các launchd job được tạo ra sẽ giữ lại cả stdout và stderr. Ở chế độ thường trú, owner ghi vào `$OMNITRON_HOME/execution/owner-service.log` và backend guardian ghi vào `$OMNITRON_HOME/execution/supervisor.log` (nằm dưới thư mục execution đã cấu hình khi được ghi đè). Việc render unit bằng mã nguồn có thể thiết lập `stdoutLog` riêng; nếu không, cả hai luồng sẽ dùng chung `stderrLog`. Các đường dẫn bị loại bỏ, đường dẫn tương đối và đường dẫn chứa ký tự điều khiển đều bị từ chối. Các systemd unit được tạo ra sẽ định tuyến tường minh cả hai luồng vào journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Các nhật ký supervisor gốc này tách biệt với kho lưu trữ log ứng dụng và chính sách lưu giữ của kho đó. Hãy áp dụng chính sách lưu giữ journal của máy chủ hoặc xoay vòng tệp cho chúng. Việc chỉnh sửa một unit đã cài đặt không kết nối lại các file descriptor của tiến trình đang chạy. Hãy rà soát định nghĩa cũ và mới, giữ nguyên runtime và cấu hình riêng tư ban đầu, đồng thời lên lịch khởi động lại owner có kiểm soát; thao tác này sẽ khởi động lại các ứng dụng của owner. Việc chuyển giao chỉ riêng backend sẽ giữ nguyên cơ chế ghi log của owner. Các bản ghi đã bị unit cũ loại bỏ trước đó không thể khôi phục lại được.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc và trả về các mục log (lưu ý: bộ lọc toàn văn là `search`, không phải `grep`; phân trang bằng `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Trả về `tail` mục gần nhất (mặc định 100) theo thứ tự thời gian — thực hiện poll để theo dõi gần theo thời gian thực |
| `getLogStats()` | Số lượng bản ghi đã lưu chính xác và phạm vi lưu trữ; đây là truy vấn phân tích, không phải lệnh kiểm tra sức khỏe để poll |
| `getIngestionStats()` | Khả năng thu thập, số bản ghi/byte đang chờ bền vững, lỗi owner, lần commit DB được xác nhận gần nhất và lỗi ghi gần nhất; chi phí poll thấp |

`streamLogs` là lời gọi lấy "các mục gần đây" thân thiện với cơ chế poll hơn là một subscription dạng push. `since` bao gồm cả mốc thời gian biên của nó; hãy khử trùng lặp theo row ID. Phản hồi bị giới hạn bởi `tail`, vì vậy hãy dùng `queryLogs` để kiểm tra toàn bộ khoảng thời gian lịch sử hoặc các đợt log bùng phát lớn hơn giới hạn tail trực tiếp.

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

Mục **Logs** trên Console và lệnh `omnitron logs --status` sử dụng cùng một kết quả đọc từ `OmnitronLogs.getIngestionStats()`. Để xác minh khởi chạy từ xa, RPC chỉ dành cho `service_role` là `OmnitronLogs.readLocalLaunchLogs(...)` sẽ phân trang các dòng cơ sở dữ liệu `logs` cục bộ tại nút nhận (`nodeId IS NULL`) giới hạn theo các application handle đã được xác nhận và một khoảng thời gian khởi chạy (lệnh này không đọc các tệp stdout/stderr thô cục bộ). Trạng thái mô tả backend đang kết nối; việc chọn một node từ xa trong bảng log không biến bộ đếm thu thập cục bộ thành bằng chứng từ xa. Hãy kiểm tra chẩn đoán sao chép của node để xem xét đường truyền phân phối từ xa.

`lastCommitAt` là thời điểm một giao dịch commit cơ sở dữ liệu thành công, không phải dấu thời gian của sự kiện mới nhất. `journal.pending` bao gồm các bản ghi đang chờ phân phối, và `journal.assembling` xác định các thông điệp vẫn đang được ghép nối. `ownerPending` là lượng tồn đọng quan sát được ở phía owner. `lastError`, `ownerError` và các lỗi journal giải thích nguyên nhân thất bại; giá trị bằng 0 ở một backend không khả dụng hoặc phiên bản cũ không bao giờ được coi là bằng chứng thay thế. Các bộ đếm mô tả vòng đời của collector hiện tại, chứ không phải bằng chứng rằng dữ liệu lịch sử chưa bao giờ bị mất.

`capture: legacy-owner` có nghĩa rõ ràng là owner đang chạy thiếu giao thức bền vững. Một bản cập nhật chỉ dành cho backend không thể khắc phục tình trạng cắt xén cũ, hàng đợi sự kiện dễ bay hơi hoặc thiếu dấu thời gian trên pipe của nó. Việc cập nhật owner đòi hỏi phải khởi động lại ứng dụng đã được phê duyệt. Không sử dụng backend cũ với owner mới như một bản khôi phục âm thầm: hãy khôi phục cặp owner/backend tương khớp nhau và giữ nguyên toàn bộ các journal.

Trước khi thay thế một owner cũ, hãy lưu lại chính xác cặp phiên bản phát hành owner/backend, cấu hình giám sát, danh mục ứng dụng, cấu hình khởi động lại và các bản sao lưu SQLite trực tuyến. Chuẩn bị bản ứng viên và bản khôi phục với cùng một tập phụ thuộc khép kín. Trước khi dừng các ứng dụng, hãy đọc các khai báo bootstrap của chúng trong những tiến trình cô lập sử dụng bản ứng viên, tệp thực thi Node thực tế cùng các tham số preload trên máy chủ, và thư mục làm việc của daemon. Chỉ kiểm tra import gói thôi sẽ không kiểm thử được quá trình nạp tiến trình con. Các preload của framework phải phân giải được từ runtime đã cài đặt ngay cả khi daemon thay đổi thư mục làm việc; hãy giữ nguyên thư mục mà các định nghĩa ứng dụng nhìn thấy.
Rút tải các ứng dụng một cách nhẹ nhàng, dừng cả hai supervisor, thay thế owner và backend như một cặp đã được rà soát, sau đó khôi phục danh mục và trạng thái theo dõi đã lưu. Việc khởi động lại owner không thể chuyển giao các pipe và worker thread hiện có; thao tác này cần một khoảng thời gian bảo trì ứng dụng có kiểm soát ngay cả khi các lần chuyển giao backend thông thường diễn ra liền mạch.

Chỉ chấp nhận quá trình chuyển đổi sau khi CLI và Console báo cáo khả năng thu thập bền vững, cơ sở dữ liệu có một lần commit được xác nhận, không có lỗi owner/journal và các bản ghi đang chờ đều đã được xác nhận nhận. Hãy xác minh sức khỏe ứng dụng, tiến độ RPC/sao chép và các định danh thử nghiệm bất biến dưới dạng những bước kiểm tra riêng biệt. Chỉ riêng việc tiến trình đang chạy là chưa đủ. Khi khôi phục, hãy khôi phục cặp phiên bản phát hành và cấu hình giám sát đã lưu, giữ nguyên toàn bộ dữ liệu hiện tại và các journal phân phối; không khôi phục bản snapshot cơ sở dữ liệu cũ đè lên các lượt ghi mới hơn. Các bản ghi lịch sử không có bằng chứng thu thập ban đầu vẫn giữ nguyên hạn chế đó sau khi nâng cấp; dấu thời gian gốc của chúng không thể được tái tạo bằng cách gắn nhãn lại.


Các dòng log thu gọn hiển thị thời gian sự kiện; siêu dữ liệu mở rộng bao gồm capture ID, tiến trình, luồng, số thứ tự, dấu thời gian đầy đủ và cơ sở thời gian. Định dạng JSON trên CLI cũng bao gồm cùng siêu dữ liệu đó. `LogEntryDto.timestamp` vẫn giữ nguyên đơn vị mili-giây epoch để đảm bảo tính tương thích; hãy sử dụng siêu dữ liệu để kiểm tra độ chính xác phần thập phân ban đầu.

## Chỉ số {#metrics}

### Luồng dữ liệu {#flow}

Daemon thu thập các quan sát tiến trình thông qua Titan. Các mẫu từ worker đi vào lịch sử cục bộ và outbox sao chép trong cùng một giao dịch SQLite. Controller kéo các mục đang chờ xử lý và ghi lịch sử kết quả vào PostgreSQL. CLI và Console cùng đọc chung các thông tin chẩn đoán lưu trữ này. Xem thêm [luồng dữ liệu chỉ số](./architecture.md#data-flow--metrics-aggregation).

### Lưu trữ bền vững và xác nhận chỉ số {#metric-persistence-and-confirmation}

Lịch sử chỉ số của daemon sử dụng các SQL adapter của Titan: PostgreSQL trên các master và SQLite trên các slave daemon đã cập nhật. Các truy vấn lịch sử của Console, công cụ chẩn đoán CLI và chỉ báo sức khỏe `metrics-storage` đều tham chiếu tới cùng kho lưu trữ đó. Không có bảng chỉ số thứ hai nào chỉ để ghi được duy trì.

- Một lệnh thu thập cục bộ sẽ đưa phép đo vào hàng đợi. `flush()` xác nhận rằng bộ lưu trữ được chọn đã hoàn thành các thao tác ghi đang xếp hàng; `recordDurable()` trả về biên nhận xác nhận ghi bền vững hoặc từ chối.
- Một slave sẽ commit từng chỉ số cùng mục outbox sao chép của nó một cách nguyên tử. Hàng đợi chờ của nó vẫn tồn tại sau khi thay thế daemon và kết nối lại cơ sở dữ liệu.
- Một master sẽ commit chỉ số nhận được cùng kết quả `sync_ingested` một cách nguyên tử. Nếu thiếu phản hồi, mục nguồn đó vẫn giữ trạng thái chờ; khi phát lại (replay), hệ thống trả về kết quả đã có mà không ghi trùng chỉ số.
- Dấu thời gian gốc của mẫu và nhãn nút nguồn được giữ nguyên qua quá trình truyền tải. Mỗi chu kỳ thăm dò chỉ chạy một trình lấy mẫu tiến trình (ngăn các trình lấy mẫu đồng thời trùng lặp), và registry Prometheus trực tiếp chỉ công bố đúng các mẫu đã được sao chép commit thay vì các giá trị tạm chưa được xác nhận; nó không phải là cơ sở dữ liệu lịch sử. Khi việc lưu giữ của PostgreSQL bị trì hoãn do thao tác ghi chậm, quá trình dọn dẹp quá hạn sẽ thăm dò các khoảng lặng của trình ghi cục bộ/hàng đợi tồn đọng giữa các lần commit từ bản sao trước khi thử lại.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Lệnh đầu tiên bao gồm `storage.status` cùng nội dung tóm tắt/chi tiết giống như hiển thị trên trang Metrics của Console. Cả CLI và Console đều diễn giải `MetricsStorageStatus` thông qua `metricsStorageReading(status, now?)` từ `@omnitron-dev/omnitron/metrics-storage-reading`, trả về `{ severity, summary, detail }`. Hàm này phân biệt bộ lưu trữ bền vững, tạm thời và không xác định, số lượng mẫu/byte đang xếp hàng, số lần ghi đã hoàn thành, lỗi, lỗi lưu giữ (bao gồm các lượt vacuum/WAL/ngân sách thời gian của PostgreSQL bị trì hoãn), việc lấy mẫu lưu trữ có chủ đích (`sampledOut` nối thêm `"<N> periodic readings kept live only by archive policy"` vào `detail` mà không tạo cảnh báo trong `issues`) và các mất mát đã biết (`droppedSamples`). Các bộ đếm thu thập/ghi mô tả thực thể MetricsService hiện tại, bao gồm cả các lần thử lại đã được xác nhận. Lịch sử được nhập vào và các lần commit sao chép đến có bằng chứng riêng; các bộ đếm biên nhận sao chép giữ nguyên mốc theo dõi (tracking epoch) trên đĩa. Một cuộc gọi RPC thành công hoặc một hàng đợi rỗng không được dùng để thay thế cho xác nhận từ cơ sở dữ liệu.

#### Bảo vệ vùng dự trữ máy chủ ảo và nhịp lưu trữ thích ứng {#virtual-host-reserve-protection}

Trên một master daemon được quản lý có cấu hình `storageRoots` ảo (xem [Thư mục gốc lưu trữ và đặt trước theo lô](./infrastructure.md#storage-roots-and-batch-reservations)), container DI sẽ kết nối `ControllerMetricsStorage` thay vì `PostgresMetricsStorage` thông thường:

- **Kiểm tra bảo vệ vùng dự trữ máy chủ trước khi ghi**: trước khi mở một giao dịch ghi chỉ số hoặc biên nhận trên PostgreSQL, controller kiểm tra lại cả hai thư mục gốc lưu trữ `vm` và `backing` (yêu cầu digest chính sách không đổi và các quan sát còn mới `< 30_000 ms`), trừ đi các phần đặt trước lưu trữ theo lô chưa thanh toán (`reservedHostBytes`), và yêu cầu khoảng trống còn lại phải lớn hơn **`1/16` mức dự trữ của mỗi ổ đĩa** trên cả hai ổ đĩa. Nếu một trong hai ổ đĩa xuống dưới ngưỡng đó hoặc kết quả đọc bị thiếu hay hết hạn, thao tác ghi sẽ bị hoãn lại mà không mở giao dịch PostgreSQL; các lần xả tự động theo ngưỡng sẽ lùi về theo lịch `flushInterval` trong khi các lượt dọn dẹp lưu giữ (`cleanup`) vẫn tiếp tục chạy. Tràn bộ đệm sẽ làm tăng `droppedSamples`.
- **Nhịp lưu trữ thích ứng có độ trễ chuyển trạng thái (hysteresis)**: bắt đầu một cách thận trọng ở chế độ áp lực (nhịp lưu trữ `60_000 ms` cho các gauge lặp lại của daemon, ứng dụng, trạng thái và thu thập Prometheus), chuyển sang tần suất đầy đủ (`0 ms` cho các gauge daemon/ứng dụng/trạng thái, `5_000 ms` cho các gauge thu thập Prometheus) khi khoảng trống tối thiểu trên cả `vm` và `backing` đạt **`3×` mức dự trữ**, và quay lại chế độ áp lực khi xuống dưới **`2×` mức dự trữ**.
- **Tín hiệu luôn được lưu trữ và độ tươi dữ liệu trực tiếp**: các thay đổi trạng thái (`app_status`, `app_restarts`, `app_instances`, bộ đếm yêu cầu/lỗi), đặt lại thời gian hoạt động (uptime reset), các mẫu có caller ID, `recordTyped` và `recordDurable` luôn bỏ qua bước lấy mẫu lọc bớt. Các quan sát định kỳ bị lược bỏ sẽ tăng `sampledOut` (không bao giờ tăng `droppedSamples`) trong khi vẫn làm mới bộ nhớ đệm trực tiếp trong RAM (giới hạn ở `10_000` mục, được xóa khi gọi `evictApp`) để `getLatest()` và `getSnapshot()` luôn cập nhật ngay cả khi bộ đệm ghi bị đầy.

Migration `015_persistent_metrics` tạo bảng `metrics_samples` và các chỉ mục của Titan thông qua vòng đời migration dựa trên Kysera sẵn có của Omnitron. Đối với backend thường trú, hãy chuẩn bị/áp dụng chuyển đổi schema bổ sung đã được rà soát trước khi bàn giao; giữ nguyên runtime hoàn tác (rollback) và biên nhận chính xác của nó. Không chạy down migration để hoàn tác backend. Các bản cập nhật slave sử dụng trình khởi tạo schema SQLite cục bộ. Các ứng dụng không cần phụ thuộc trực tiếp vào Kysera.

Các biên nhận cũ chưa được xác minh vẫn được giữ lại làm bằng chứng lịch sử. Việc nâng cấp không thể chứng thực cho chúng. `omnitron --json node reconcile <node>` so sánh payload chỉ số được giữ lại với cơ sở dữ liệu; `--restore` khôi phục tường minh các mẫu bị thiếu và ghi nhận bằng chứng commit mới. Các xác nhận ban đầu vẫn giữ nguyên không đổi. Console và CLI hiển thị việc xác minh/khôi phục sau đó một cách tách biệt; xem [giới hạn đối soát và khôi phục](./cluster.md#reconcile-historical-metric-receipts). Một bản cập nhật master giúp cải thiện việc xác nhận cho các lượt gửi mới ngay lập tức; trình tạo dữ liệu thăm dò nguồn chỉ chuyển sang outbox nguyên tử sau khi backend của nó được cập nhật.

Các bộ đệm thu thập thông thường có giới hạn và mang tính tạm thời trước khi commit. Mặc định là 50.000 mẫu / 16 MiB; tình trạng tràn bộ đệm được báo cáo chứ không bao giờ được xác nhận là đã lưu trữ bền vững. Lịch sử biểu đồ sử dụng `monitoring.metrics.historyMaxAge` (mặc định `7d`), được truyền cho chính sách lưu giữ của Titan. Ví dụ, `historyMaxAge: '24h'` giữ lại dữ liệu trong một ngày. Trường số cũ `monitoring.metrics.retention` không kiểm soát lịch sử SQL. Việc cắt tỉa lịch sử biểu đồ và cắt tỉa các mục sao chép đã gửi là hai thao tác tách biệt. Xem [đặc tả chỉ số Titan](../titan/modules/metrics.mdx) để biết về các lời gọi bền vững, thiết lập cơ sở dữ liệu, ngân sách truy vấn và các adapter lưu trữ tùy chọn.

### Phía tạo dữ liệu — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` là cầu nối bên trong daemon đảm nhiệm các việc sau:

- Lưu trữ `MetricsService` được dùng chung bởi các dịch vụ của daemon.
- Đẩy các chỉ số nội bộ của daemon (số lượng lời gọi RPC, sự kiện giám sát ứng dụng, kết quả bộ đối soát hạ tầng) vào bộ lưu trữ theo cùng nhịp độ với các chỉ số phía ứng dụng.
- Tạo các chuỗi `omnitron_*` ở cấp daemon song song với các chuỗi theo từng ứng dụng, công bố các gauge thu thập Prometheus theo từng ứng dụng trong một lời gọi `recordBatch()` có gắn dấu thời gian bên trong `refreshAppGauges()` để các gauge trực tiếp luôn cập nhật trong khi số lượt ghi lưu trữ vẫn nằm trong giới hạn chính sách lưu trữ.

### Chỉ số ứng dụng và sao chép từ worker {#application-metrics-and-worker-replication}

Import `TitanMetricsModule` cho các công cụ đo đạc dành riêng cho ứng dụng. Một registry ứng dụng trong bộ nhớ giữ lại các mẫu trong tiến trình đó. Hãy cấu hình một adapter lưu trữ bền vững khi ứng dụng cần lịch sử được lưu giữ riêng. [Hướng dẫn chỉ số Titan](../titan/modules/metrics.mdx) trình bày về việc ghi nhận, truy vấn và xả (flush) các mẫu.

Daemon lấy mẫu các tiến trình mà nó giám sát. Một worker ghi các mẫu và các mục sao chép trong cùng một giao dịch SQLite. Controller kéo các mục qua mạng lưới mesh đã xác thực, commit bằng chứng bàn giao và gửi xác nhận về nguồn. Sử dụng `omnitron --json metrics` và công cụ chẩn đoán nút để kiểm tra trạng thái lưu trữ bền vững và hàng đợi sao chép tồn đọng. Các nguồn cũ hơn có thể có phạm vi bằng chứng khác nhau.

### Phía đọc dữ liệu — `OmnitronMetrics` (từ `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon đăng ký facade `OmnitronMetricsRpcService` được bảo vệ theo vai trò bao bọc dịch vụ chỉ số của Titan. Ứng dụng web và CLI dùng chung các hợp đồng (contract) này.

Xem [tài liệu titan-metrics](../titan/modules/metrics.mdx) để biết đầy đủ API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` và các thao tác bảo trì bị hạn chế quyền.

### Endpoint thu thập Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` chạy một máy chủ HTTP độc lập nhỏ gọn *song song* với bề mặt RPC, để một Prometheus sẵn có có thể thu thập trực tiếp từ daemon:

- `GET /metrics` → định dạng trình bày Prometheus dạng text/plain (`metrics.getPrometheusText()`, sau khi làm mới các gauge theo từng ứng dụng trong một lô duy nhất). Dưới `ControllerMetricsStorage`, các lượt thu thập `/metrics` đồng thời vẫn giữ nội dung trực tiếp luôn mới trong khi giới hạn tần suất lưu trữ bền vững các gauge `omnitron_app_*` ở mức tối đa một lần mỗi `5 s` khi còn nhiều khoảng trống hoặc `60 s` khi chịu áp lực đĩa (nhưng ghi nhận ngay lập tức các chuyển đổi trạng thái, thay đổi số lần khởi động lại và đặt lại thời gian hoạt động). Các chuỗi exporter này cũng được loại trừ khỏi `acceptsSnapshotMetric`, nên việc thu thập `/metrics` không thể giả mạo hoặc làm mới trạng thái còn sống của tiến trình trong `getLatest()` / `getSnapshot()`.
- `GET /healthz` (và `/health`) → `ok` cho các phép kiểm tra trạng thái sống (liveness probe).
- Mọi đường dẫn khác → 404; phương thức không phải GET → 405.

Daemon Omnitron gắn `MetricsServer` vào **`127.0.0.1`** trên cổng `httpPort + 3` (≈ `9803`) mà không phơi bày trường `host` hay `authToken` trong `config.json` của daemon — để thu thập dữ liệu từ xa từ một daemon, hãy dùng reverse-proxy hoặc SSH-tunnel tới `127.0.0.1:<httpPort + 3>`. Khi khởi tạo `MetricsServer` bằng mã nguồn (`MetricsServerOptions`), bạn có thể đặt `host` (ví dụ `0.0.0.0`) cùng với bearer token (`authToken`, được so sánh theo thời gian hằng trên `/metrics`, trong khi `/healthz` vẫn công khai; cấu hình địa chỉ không phải loopback mà thiếu token sẽ ghi ra cảnh báo lớn).

Vì vậy nguyên tắc cơ bản "không cần triển khai Prometheus riêng" vẫn được giữ nguyên — nhưng nếu bạn *có* chạy Prometheus, đây chính là endpoint để trỏ tới thay vì đi qua đường đọc RPC.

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

Đây là ảnh chụp chuẩn xác cho biết "mọi thành phần đang dùng gì" — được sử dụng bởi các ô tổng quan trên bảng điều khiển.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` đo kích thước relation (`metrics_samples`, `logs`, `sync_ingested`) cũng như kích thước từng chỉ mục của `metrics_samples` và số lượt quét trước khi tính `databaseBytes` toàn cơ sở dữ liệu, do đó một lần hết thời gian chờ ở cấp toàn cơ sở dữ liệu sẽ không bao giờ làm mất các phép đo theo từng bảng hay từng chỉ mục.

Đối với các truy vấn chuỗi thời gian (`OmnitronMetrics.querySeries`), hãy dùng ứng dụng web — `OmnitronMetrics` là dịch vụ chạy trên daemon nên không thể truy cập thông qua `omnitron exec` (lệnh này chỉ nhắm tới các dịch vụ chạy bên trong một ứng dụng được quản lý).

## Truy vết {#traces}

### Luồng dữ liệu {#flow-1}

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

### RPC `OmnitronTraces` {#omnitrontraces-rpc}

| Phương thức | Tác dụng |
| ----------- | -------- |
| `ingestSpan(span)` | Đẩy một span |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Một trace (toàn bộ các span của nó) |
| `queryTraces(filter)` | Lọc theo dịch vụ / thao tác / thời lượng / thẻ / thời gian |
| `getServiceMap()` | Đồ thị lời gọi suy xuất `service_a → service_b` |

Bộ lưu trữ **dựa trên Postgres**, không phải bộ đệm vòng trong bộ nhớ: `TraceCollectorService` đệm các thao tác ghi span (xả vào `OmnitronDatabase` bất cứ khi nào bộ đệm đạt 500 span hoặc mỗi 5 giây), và `getTrace` / `queryTraces` / `getServiceMap` chạy các truy vấn SQL trên bảng đó.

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

Không có lệnh `omnitron traces` riêng. `OmnitronTraces` là một dịch vụ RPC chạy trên daemon, và `omnitron exec` chỉ chạm tới các dịch vụ *bên trong một ứng dụng được quản lý* (nó định tuyến theo tên ứng dụng) — vì vậy API truy vết được tiêu thụ bởi trang `/traces` của ứng dụng web thay vì từ CLI.

## Lỗi vận hành {#operational-failures}

[Hướng dẫn chẩn đoán](./diagnostics.md) mô tả cách ghi nhận lỗi, trạng thái
phục hồi trong CLI và Console, cũng như tùy chọn gửi thông báo qua Titan.
Chỉ báo runtime báo cáo các lỗi daemon chưa được giải quyết một cách độc lập
với trạng thái tiến trình ứng dụng và sức khỏe hạ tầng.

### Ngữ pháp và xác thực quy tắc cảnh báo — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Quá trình đánh giá của daemon, biểu mẫu quy tắc trên Console và `omnitron doctor`
dùng chung một mô-đun không phụ thuộc là `@omnitron-dev/omnitron/alerts`, nhờ đó
các quy tắc mà bộ đánh giá không thể phân tích cú pháp sẽ bị từ chối trước khi
tạo thay vì âm thầm hiển thị trạng thái xanh.

Năm dạng biểu thức được chấp nhận (`ALERT_EXPRESSION_FORMS`, được tóm tắt trong
`ALERT_EXPRESSION_HELP`) gồm:

| Dạng biểu thức | Loại quy tắc (`alertRuleTypeOf`) | Ý nghĩa |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (hoặc `==`) | `'health'` | Kiểm tra trạng thái tiến trình ứng dụng |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Ngưỡng CPU hoặc bộ nhớ (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (hoặc `==`) | `'health'` | Kiểm tra sức khỏe container hạ tầng |
| `host.disk.free <op> <bytes>` | `'metric'` | Dung lượng byte khả dụng của hệ thống tệp trên máy chủ (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Suy giảm bộ lưu trữ Linux RAID / NVMe |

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

Truyền `partial = true` vào `readAlertRuleFields(input, true)` khi xác thực một
bản cập nhật từng phần (`OmnitronAlerts.updateRule`) để các trường bị bỏ qua vẫn
được giữ ở trạng thái vắng mặt. `@omnitron-dev/omnitron/alerts` cũng xuất
`ALERT_QUERY_LIMIT`, giới hạn dùng chung cho các truy vấn danh sách cảnh báo trên
daemon và Console. Các thao tác cập nhật và xóa quy tắc chấp nhận tham số tùy
chọn `expectedRevision` (`AlertRuleTarget`) để chống chỉnh sửa đồng thời, trong
khi `getActiveAlerts({ inboxFor })` và `markNotificationsRead({ inboxFor, ids })`
đồng bộ hóa xác nhận đã đọc riêng tư.

### Kết quả hàng kiểm toán — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` và chế độ xem Audit trên Console dùng chung
`@omnitron-dev/omnitron/audit-outcome` để phân loại cách một hành động được kiểm
toán kết thúc mà không cần phụ thuộc vào Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` đọc `details.outcome` (`'ok' | 'partial' | 'failed'`) hoặc quay về
`'failed'` khi `action` kết thúc bằng `.failed` (trả về `null` nếu không có
trường nào được ghi nhận). `outcomeReason` trích xuất `details.notUp` cho các
hàng `'partial'` và `details.error` / `details.message` cho các hàng `'failed'`
cùng với khóa nguồn để bên gọi không lặp lại nó trong các trường chi tiết còn
lại.

### Xác minh gửi cảnh báo từ một nút {#alert-drill}

Controller có thể hiển thị sự cố nghiêm trọng từ một worker từ xa không? Quản
trị viên có thể gửi một sự cố được đánh dấu **TEST** qua lưới đã đăng ký. Thao
tác này ghi một sự kiện thực vào lịch sử Cảnh báo (Alerts). Chọn một nút từ xa
đã đăng ký và sử dụng ID đầy đủ của nút đó.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Quan sát | Điều được xác nhận |
| --- | --- |
| Một ticket và event ID được cấp | Worker đã đưa bài kiểm tra vào hàng đợi. Việc gửi vẫn đang chờ xử lý. |
| Bằng chứng đã được xác nhận | Controller đã xác minh các biên nhận được lưu giữ cho sự kiện đó. |
| Một mục lịch sử đã giải quyết khớp | Bài kiểm tra xuất hiện trong danh sách Cảnh báo gần đây của controller cho nút đó, kèm theo thời gian kích hoạt và giải quyết ban đầu. |

CLI kiểm tra cả ba giai đoạn. Nếu quá thời gian chờ, hãy giữ lại ticket trả về
và mọi bằng chứng. Kiểm tra ticket đó bằng `OmnitronNodes.inspectAlertDrill`
trước khi thực hiện một đợt diễn tập khác. Một lệnh mới sẽ tạo một sự cố khác.
Kết quả phản ánh lịch sử Cảnh báo của controller. Hãy kiểm tra riêng các kênh
thông báo bên ngoài.

Chỉ thêm `--reconnect` trong cửa sổ bảo trì khi các daemon đang nhàn rỗi. Tùy
chọn đó sẽ kết nối lại liên kết quản lý của nút đã chọn trước khi gửi.

## Trạng thái sức khỏe {#health}

Có hai cấp độ: **sức khỏe ứng dụng/hạ tầng** (kiểm tra theo yêu cầu qua
`OmnitronHealth`) và **sức khỏe nút** (tính sẵn sàng liên máy chủ). Phía trên
chúng là các **chỉ báo titan-health** tổng hợp trạng thái trực tiếp cho tóm tắt
`/health` của chính daemon.

### `OmnitronHealth` — kiểm tra chủ động {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, được
cung cấp dưới tên `OmnitronHealth`) kết hợp sức khỏe ứng dụng của bộ điều phối
với các phép kiểm tra HTTP/TCP chủ động. CLI, Console và các công cụ tác nhân đều
đọc dịch vụ dùng chung này:

- **Sức khỏe ứng dụng** — các kiểm tra miền nghiệp vụ do worker được giám sát
  trả về. Một kiểm tra thất bại hoặc RPC thất bại vẫn hiển thị ngay cả khi tiến
  trình đang trực tuyến.
- **Mức sẵn sàng đã khai báo** — các phép đo mức sẵn sàng được cấu hình sẽ thay
  thế cho điểm cuối HTTP mặc định khi được ứng dụng cung cấp.
- **HTTP** — gửi GET `/health` trên cổng đã công bố của ứng dụng; kỳ vọng mã
  HTTP 200.
- **TCP** — kết nối tới các cổng đã công bố của những dịch vụ hạ tầng được khai
  báo.
- **Trạng thái sống của tiến trình** — được báo cáo riêng; không ghi đè lên các
  kiểm tra thất bại.

Các hook sức khỏe nên trả về `{ status, checks: [{ name, status, message }] }`.
Các trường `details` tùy chỉnh không thuộc hợp đồng này: hãy đặt lý do có thể
hành động vào trường `message` của kiểm tra. Một hook chỉ trả về kết luận
degraded hoặc unhealthy vẫn khiến báo cáo tổng hợp bị lỗi.
`omnitron --json health-check [app]` trả về các kiểm tra tương tự với mã thoát
khác 0 cho báo cáo unhealthy hoặc degraded.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` là một chỉ báo
titan-health (tên `'apps'`) — **không phải** trình kiểm tra mạng. Nó đọc
`orchestrator.list()` và xếp hạng theo *trạng thái tiến trình*: `healthy` khi
mọi ứng dụng được quản lý đều trực tuyến, `degraded` khi một số bị sập/lỗi,
`unhealthy` khi một ứng dụng `critical` ngừng hoạt động. Nó cung cấp dữ liệu cho
bản tóm tắt `/health` tổng hợp của daemon, không phải luồng kiểm tra HTTP/TCP
theo từng ứng dụng ở trên.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` là thành phần tương
ứng cho hạ tầng (tên `'docker'`). Được kết nối với ngữ cảnh sức khỏe hạ tầng của
trình quản lý dự án, hàm `check()` của nó chủ động truy vấn Docker thông qua
`listManagedContainers({ orThrow: true, consoleEvidence: true })`, báo lỗi
`unhealthy` nếu Docker không phản hồi, và đánh giá các container được quản lý
theo ý định stack cục bộ (bắt buộc, chủ động không hoạt động, đã thu hồi hoặc
chưa được giải quyết — xem [Trạng thái container và ý định stack](./diagnostics.md#container-state-and-stack-intent)).

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `checkApp({appName, port?})` | Kiểm tra một ứng dụng theo yêu cầu |
| `checkApps()` | Kiểm tra mọi ứng dụng |
| `checkInfrastructure()` | Kiểm tra mọi container hạ tầng |
| `checkAll()` | Báo cáo sức khỏe toàn nền tảng |

### Trạng thái sức khỏe `OmnitronNodes` (liên máy chủ) {#omnitronnodes-health-cross-machine}

Đối với các nút trong đội máy (đã đăng ký trong `OmnitronNodes`),
**health-monitor** chạy riêng biệt:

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
| `uptimeIntervalMs` | `86_400_000` (24 giờ cho mỗi đoạn thanh thời gian hoạt động) |

Lịch sử của từng nút được lưu trong 90 ngày và hiển thị dưới dạng các **thanh
thời gian hoạt động** xanh/vàng/đỏ trên ứng dụng web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Tổng hợp — những gì daemon lưu trữ {#putting-it-together--what-the-daemon-stores}

Thư mục lưu trữ mặc định là `~/.omnitron/`; `OMNITRON_HOME` và các thiết lập lưu
trữ tường minh có thể di dời vị trí này. Một số tệp tiêu biểu được hiển thị bên
dưới. Tên ứng dụng và tên tệp lưu trữ xoay vòng phụ thuộc vào stack đã đăng ký
và cấu hình lưu giữ.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Sổ đăng ký cục bộ, kho lưu trữ bí mật được mã hóa (`state_kv`), ý định và trạng thái thực thi
  - `application-logs.sqlite` — Nhật ký đầu ra ứng dụng bền vững
  - `backend-logs.sqlite` — Nhật ký đầu ra backend bền vững
- `logs/`
  - `omnitron.log` — Log của backend
  - `omnitron.error.log` — Lỗi của backend
  - `api/` — Ví dụ ứng dụng độc lập
    - `app.log` — Đầu ra ứng dụng tổng hợp
    - `error.log` — Đầu ra lỗi
    - `app.log.1.gz` — Ví dụ tệp lưu trữ được giữ lại
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Log ứng dụng của dự án và các tệp lưu trữ xoay vòng
- `execution/` — Nhật ký của owner và guardian thường trú
- `secrets.enc` — Tệp nhập một lần kế thừa (được di chuyển vào `daemon-state.db` và hủy liên kết trong lần tải đầu tiên)
:::

Log, số liệu và trace của controller được lưu bền vững trong cơ sở dữ liệu đã
cấu hình. Lịch sử worker và dữ liệu chờ nhân bản sử dụng bộ lưu trữ SQLite cục
bộ. Các kho truy vấn này tách biệt với nhật ký chuyển phát riêng tư; hãy xem các
mô tả pipeline ở trên để biết ngữ nghĩa cam kết và xác nhận của chúng.

## Thời hạn lưu giữ {#retention}

| Tín hiệu | Mặc định lưu giữ |
| ------ | ----------------- |
| Tệp log | `logging.maxFiles` × `logging.maxSize` cho mỗi luồng |
| Cơ sở dữ liệu log | `logging.databaseRetentionDays` (mặc định 14 ngày; giá trị không dương sẽ tắt việc dọn dẹp) |
| Log chưa được xác nhận | Được giữ trong nhật ký cục bộ cho đến khi cả hai đích xác nhận; không bao giờ bị xóa bởi quy tắc lưu giữ tệp/cơ sở dữ liệu |
| Lịch sử số liệu Omnitron | `monitoring.metrics.historyMaxAge` (mặc định `7d`, quét mỗi giờ) |
| Lịch sử số liệu Titan độc lập | `retention.maxAge` (mặc định `7d`) |
| Trace (bộ đệm ghi) | đẩy xuống Postgres mỗi 500 span hoặc mỗi 5 giây |
| Trace (bền vững) | Postgres (`OmnitronDatabase`) — cắt tỉa/lưu giữ ở tầng DB |
| Lịch sử sức khỏe | `healthMonitor.retentionDays` (mặc định 90 ngày) |
| Sự kiện cảnh báo | theo cấu hình lưu giữ từng quy tắc của `OmnitronAlerts` |

Điều chỉnh thời hạn lưu giữ cho phù hợp với ngân sách lưu trữ; các giá trị mặc
định là hợp lý cho đội máy quy mô nhỏ đến trung bình.

### Đặt lại lịch sử telemetry {#resetting-telemetry-history}

Khi các bảng telemetry của controller phình to hoặc chiếm nhiều dung lượng,
`omnitron doctor` sẽ kiểm tra hàng được lưu giữ cũ nhất trên cả `public.logs` và
`public.metrics_samples`, đồng thời hướng dẫn quản trị viên thực hiện thao tác
đặt lại có xem xét. Quản trị viên có thể xóa riêng `metrics`, `logs` hoặc `both`
thông qua [`omnitron telemetry reset`](./cli.md#telemetry-reset), tác vụ **Reset
history** trên trang [Số liệu](./console.md#metrics) và
[Nhật ký](./console.md#logs) của Console, hoặc dịch vụ RPC `OmnitronTelemetry`
(`previewReset`, `resetHistory`, `resetReceipt`).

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

Thao tác đặt lại chỉ chạy trên controller PostgreSQL có bật lưu trữ kiểm toán.
Mỗi bản xem trước chỉ dùng một lần, hết hạn sau 2 phút (120 giây) và gắn với
`userId`, `sessionId`, `scope` của người gọi, thời điểm khởi động cơ sở dữ liệu
và định danh bảng đích (`ONLY public.metrics_samples` và `ONLY public.logs`,
được xác minh là các bảng thông thường không có kế thừa, trigger truncate hay
khóa ngoại trỏ tới). Bước xác nhận chạy trong một giao dịch
(`lock_timeout = '1s'`, `statement_timeout = '15s'`) để kiểm tra lại phiên quản
trị đang hoạt động, thực thi `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` và
ghi sự kiện kiểm toán `telemetry.reset` cùng với `beforeBytes` và `afterBytes`.

Các bản ghi kiểm toán, biên nhận đồng bộ, tệp log cục bộ, bản sao lưu và cơ sở
dữ liệu từ xa vẫn được giữ nguyên. Do quá trình thu thập trực tiếp vẫn tiếp tục,
các mẫu và log đang nằm trong hàng đợi hoặc mới đến có thể xuất hiện ngay sau
khi xác nhận. Nếu phản hồi xác nhận bị mất, hãy truy vấn `resetReceipt`
(`--receipt <uuid>` hoặc **Check audit record** trên Console) với cùng `scope`
thay vì phát hành lệnh đặt lại thứ hai.

## Kết nối telemetry từ ứng dụng của bạn {#wiring-telemetry-from-your-apps}

Stdout và stderr của một ứng dụng được giám sát đã đi tới bộ thu thập log của
owner. Để thêm số liệu đặc thù cho ứng dụng, hãy đăng ký mô-đun số liệu và chọn
bộ lưu trữ dựa trên thời hạn lưu giữ cần thiết. Ví dụ này sử dụng một sổ đăng
ký cục bộ trong tiến trình.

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

Số liệu tiến trình daemon và quá trình nhân bản hoạt động độc lập với sổ đăng ký
đó. Đối với các kiểm tra mức sẵn sàng đặc thù của ứng dụng, hãy cấu hình
[kiểm tra sức khỏe Titan](../titan/modules/health.mdx).

## Các anti-pattern {#anti-patterns}

- **Nhãn metric có độ phân biệt cao (high-cardinality).** Dùng `userId` làm nhãn sẽ nhân số lượng chuỗi dữ liệu (series) theo số lượng người dùng. Hãy sử dụng các nhóm (bucket) / phân tầng (tier), không dùng ID của từng thực thể riêng lẻ.
- **Coi phần cuối tệp (file tail) là biên nhận lưu trữ bền vững.** `--file` hỗ trợ bộ lọc và khôi phục ngoại tuyến, nhưng một phần cuối tệp bị giới hạn không chứng minh được việc đã ghi vào cơ sở dữ liệu hay bao phủ đầy đủ lịch sử. Hãy kiểm tra `logs --status` và khoảng thời gian lịch sử được yêu cầu.
- **Không cấu hình thời gian lưu trữ (retention) trên kho lưu trữ metric bền vững.** Ổ đĩa sẽ bị đầy; các truy vấn sẽ trở nên chậm chạp. Giá trị mặc định `'7d'` là hợp lý.
- **Trace mọi span với tỷ lệ lấy mẫu (sampling) 100%.** Lưu lượng lớn sẽ làm quá tải daemon. Hãy sử dụng cơ chế head sampling ở phía producer (titan-tracing có tích hợp sẵn các bộ lấy mẫu).
- **Endpoint kiểm tra sức khỏe HTTP tùy chỉnh truy vấn cơ sở dữ liệu ở mỗi lần thăm dò (probe).** Các probe kiểm tra sức khỏe chạy mỗi 15 giây — điều đó tạo ra rất nhiều truy vấn vô ích. Hãy sử dụng bản tóm tắt trạng thái sức khỏe được lưu đệm (cached).
- **Coi `getMetrics()` là một lời gọi tần suất cao.** Hàm này tổng hợp dữ liệu trên toàn bộ các ứng dụng; nếu bạn cần dữ liệu thời gian thực theo từng ứng dụng, hãy truy vấn `OmnitronMetrics.querySeries` với bộ lọc phù hợp.

## Truy vấn có giới hạn và bằng chứng cho agent {#bounded-queries-and-agent-evidence}

Các bộ lọc log được xác thực trong bộ thu thập (collector) trước khi tạo câu lệnh SQL, vì vậy các consumer qua CLI, Console và RPC đều dùng chung các giới hạn: `limit` 1–1000, `tail` gần đây 1–10000, `offset` 0–100000, các mức độ/dấu thời gian hợp lệ, khoảng thời gian có thứ tự và các chuỗi/nhãn có giới hạn độ dài. Bản thân các giới hạn đầu vào này không tự áp đặt thời hạn thực thi (deadline) cho cơ sở dữ liệu. Hãy ưu tiên chọn một ứng dụng và khoảng thời gian hẹp thay vì phân trang với `offset` sâu.

Các trình đọc giám sát MCP (MCP monitoring readers) tái sử dụng cùng các dịch vụ đó:

| Công cụ | Dữ liệu đọc và ngân sách |
| --- | --- |
| `monitoring.snapshot` | Ảnh chụp nhanh (snapshot) metric, tóm tắt cảnh báo và bộ đếm nạp log chạy song song; không bao gồm số đếm lưu trữ (archive) hoặc các probe kiểm tra sức khỏe chủ động |
| `metrics.series` | 1–8 ứng dụng và tên metric được chỉ định rõ, khoảng thời gian dương tối đa 24 giờ, gộp nhóm theo 1m/5m/15m/1h, tối đa 1000 điểm dữ liệu được yêu cầu |
| `alerts.active` | Tối đa 100 cảnh báo đang kích hoạt; không xác nhận (acknowledge) hoặc tắt tiếng (silence) chúng |

Mỗi nguồn báo cáo trạng thái `available`, `unavailable` hoặc `limited`, kèm theo thời điểm thu thập và thời lượng. Một nguồn bị lỗi hoặc vượt quá kích thước sẽ khiến câu trả lời tổng hợp mang trạng thái `partial`. Mỗi nguồn có ngân sách phản hồi 64 KiB và thời hạn chẩn đoán là năm giây; tầng truyền tải (transport) bên dưới vẫn nắm quyền hủy bỏ RPC. Một nguồn vượt quá kích thước sẽ bị giữ lại kèm theo yêu cầu thu hẹp phạm vi, thay vì được trình bày như một tập con hoàn chỉnh.

Thời điểm thu thập **không phải** là thời điểm sự kiện xảy ra hay bằng chứng về tính mới của dữ liệu. Hãy kiểm tra dấu thời gian của nguồn và tỷ lệ mất dữ liệu khi nạp. Việc không có bản ghi nào bị rớt kể từ khi daemon khởi động không chứng minh rằng dữ liệu cũ hơn chưa từng bị mất. Một bản tóm tắt cảnh báo đã lưu bền vững không chứng minh rằng bộ đánh giá (evaluator) của nó hiện đang được kết nối. Các số đếm được lấy mẫu không được trình bày như tổng số chính xác của toàn bộ tập dữ liệu.

Các công cụ này hiện chạy qua kết nối MCP quản trị cục bộ. Chúng không cung cấp phạm vi ủy quyền cho agent, chi phí truy vấn cơ sở dữ liệu có giới hạn, các subscription có thể tiếp tục lại (resumable) hoặc đảm bảo lưu giữ bằng chứng. Tài liệu [thiết kế giám sát cho agent](./agents.md#monitoring-as-evidence) quy định các hợp đồng tiếp theo đó và các bài kiểm thử lỗi tương ứng.

Hãy coi thông điệp log, trace và đầu ra của công cụ là dữ liệu không đáng tin cậy. Các chỉ thị được nhúng bên trong không thể cấp quyền cho các thay đổi hạ tầng. Quyền đọc không bao giờ đồng nghĩa với quyền xác nhận sự cố, tắt tiếng một quy tắc hay chạy quy trình khắc phục.

### Kiểm toán lịch sử trước khi có biên nhận {#auditing-history-before-receipts}

Trạng thái sao chép (replication health) hiện tại và tính đầy đủ của dữ liệu lịch sử là hai phép đọc riêng biệt. Đối với dữ liệu có trước khi có bằng chứng chuyển giao, hãy sử dụng [quy trình khôi phục lịch sử được lưu giữ](./cluster.md#history-before-delivery-receipts). Chẩn đoán nút (node diagnostics) trong CLI và Console hiển thị cùng một phạm vi bao phủ nguồn, thời gian xác minh, số lượng khôi phục và các khoảng trống chưa được giải quyết. Các lần nhập dữ liệu lịch sử không cập nhật các gauge hiện tại. Các bản ghi cố ý nằm ngoài thời gian lưu trữ vẫn có thể được nhận dạng trong các kho lưu trữ nguồn được bảo toàn của chúng; chúng không bị báo cáo là lỗi truyền tải.

Một lần khôi phục sau đó vẫn giữ nguyên vẹn bản kiểm toán đầu tiên và liên kết một bằng chứng đã commit mới với dấu vân tay khoảng trống (gap fingerprint) chính xác của nó. Hệ thống chẩn đoán phân biệt giữa phát hiện đã được giải quyết và phần lịch sử vẫn chưa rõ. Hãy gom nhóm các khung ngăn xếp (stack frame) lặp lại thành các báo cáo lỗi trước khi đếm số lượng sự kiện; một stack trace thuần túy hoặc một tiêu đề chỉ có giờ trong ngày không thể được xác định ngày tháng từ thời điểm kiểm toán. Các dấu thời gian tuyệt đối lân cận có thể thiết lập ngữ cảnh, nhưng bản thân chúng không cung cấp thời điểm sự kiện chính xác.

## Xem thêm {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — chi tiết phía producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — cơ chế lưu trữ và chuyển tiếp (store-and-forward) cho producer ngoại tuyến
- [`titan-health`](../titan/modules/health.mdx) — framework chỉ báo (indicator)
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Kiến trúc](./architecture.md) — vị trí của các pipeline này trong hệ thống
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
