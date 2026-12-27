---
sidebar_position: 10
id: "vi/omnitron/observability"
slug: "/vi/docs/omnitron/observability"
title: "Khả năng quan sát"
description: "Cách log, metric, trace và tín hiệu sức khỏe vận hành trong Omnitron."
locale: "vi"
canonicalId: "omnitron/observability"
canonicalSha256: "ceb9b6c089655e9e"
---

# Khả năng quan sát {#observability}

Các ứng dụng được giám sát có thể phát ra log, metric, trace và tín hiệu sức khỏe thông qua Titan và Omnitron. Những tín hiệu khả dụng phụ thuộc vào các module của ứng dụng, cấu hình instrumentation và hệ thống lưu trữ đã cấu hình. Việc một daemon đang chạy không đồng nghĩa với việc instrumentation đã đầy đủ. Cấu hình cơ sở không yêu cầu triển khai riêng Prometheus, Loki hay Tempo.

Trang này mô tả toàn bộ các pipeline đó từ đầu đến cuối để bạn biết cần điều chỉnh tham số nào và kiểm tra nơi lưu trữ nào khi có sự cố xảy ra.

Đã đối chiếu và xác thực với `apps/omnitron/src/{observability,monitoring,services}/`.

## Bốn pipeline {#the-four-pipelines}

| Tín hiệu | Thành phần phụ trách | Lưu trữ | Giao diện truy xuất |
| ------ | ----- | ------- | -------- |
| **Log** | Thu thập bởi Titan PM + `LogManager` + `LogCollectorService` | Nhật ký chuyển phát SQLite nội bộ; tệp riêng cho từng ứng dụng; bảng `logs` trong PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metric** | `MetricsBridge`, lớp lưu trữ Titan và `OmnitronSync` | PostgreSQL trên các controller, lịch sử SQLite và outbox trên các worker | CLI và Console truy vấn `OmnitronMetrics` |
| **Trace** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), có bộ đệm ghi (write-buffered) | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Sức khỏe (Health)** | `OmnitronHealth` (probe ứng dụng/hạ tầng) + trình giám sát sức khỏe `OmnitronNodes` (toàn cụm) | Cửa sổ trượt trong state-store / lịch sử node | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM thiết lập cơ chế thu thập đầu ra trước khi tiến trình đạt trạng thái sẵn sàng, bao gồm cả các worker được thay thế bởi pool. Một trình đọc UTF-8 xử lý từng pipe từ lúc khởi tạo tiến trình cho đến EOF. Khi quá trình khởi tạo thất bại, hệ thống không yêu cầu phải tồn tại `WorkerHandle` trước khi đầu ra được ghi vào bộ lưu trữ. Stdout và stderr từ các thực thể tiến trình khác nhau được ghép nối riêng biệt. Cùng một bản ghi chuẩn hóa sẽ cung cấp dữ liệu cho tệp, cơ sở dữ liệu và quá trình nhân bản (replication).

Các tệp phân phối cục bộ là `data/application-logs.sqlite` và `data/backend-logs.sqlite` nằm trong thư mục lưu trữ Omnitron đã cấu hình. Chúng sử dụng SQLite WAL với `synchronous=FULL` và quyền truy cập riêng tư. Các thông điệp đang chờ xử lý và các bản ghi đã hoàn tất đều được bảo toàn qua quá trình thay thế tiến trình. Hệ thống không áp dụng cơ chế loại bỏ theo thứ tự cũ nhất trước (oldest-first eviction) đối với các log chưa được xác nhận. Quá trình khôi phục kiểm tra danh tính khởi động máy chủ (host boot) và thời điểm bắt đầu tiến trình của bên ghi, không chỉ dựa vào PID. Cơ chế này định kỳ kiểm tra lại các bản ghi chưa hoàn tất, nhờ đó một backend trước đó bị dừng sau khi bàn giao (handoff) sẽ không làm các bản ghi này bị mắc kẹt cho đến lần khởi động lại tiếp theo. Nếu không thể xác minh vòng đời của bên ghi ban đầu, các byte đó vẫn ở trạng thái chờ kèm theo thông tin chẩn đoán rõ ràng; chúng không bị đóng gói hoàn tất khi bên ghi vẫn có thể đang tiếp tục ghép nối. Trên macOS, tất cả trình đọc tiến trình sử dụng UUID phiên khởi động (boot-session UUID) và dấu thời gian khởi tạo được ghi nhận tường minh theo UTC. Các dấu thời gian kiểu cũ không lưu giữ múi giờ: việc thay đổi cách hiển thị hoặc danh tính pha trộn giữa kiểu cũ và UTC không chứng minh được rằng bên ghi đã thoát. Các byte chưa hoàn tất của nó vẫn ở trạng thái chờ cho đến khi ghi nhận tiến trình kết thúc ở mức hệ điều hành hoặc phát hiện thay đổi đã được xác minh của lần khởi động máy chủ. Nếu bộ thu thập không thể ghi vào journal, pipe sẽ bị tạm dừng và cùng khung dữ liệu (frame) đó sẽ được thử lại. Hãy theo dõi dung lượng lưu trữ khả dụng: áp lực ngược (backpressure) cuối cùng có thể làm nghẽn một ứng dụng vẫn tiếp tục ghi vào một pipe đã đầy.

Phản hồi từ cơ sở dữ liệu chỉ được xác nhận sau khi giao dịch (transaction) bao bọc nó đã commit. Xác nhận trên PostgreSQL yêu cầu `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` và bảng `logs` có ghi WAL (logged table). SQLite bền vững yêu cầu WAL với `FULL`/`EXTRA`, hoặc rollback journal trên đĩa với `EXTRA`. Các hàng cục bộ của slave và outbox nhân bản dùng chung một giao dịch. Các lần thử lại giữ nguyên ID ban đầu; nội dung xung đột dưới một ID đã tồn tại sẽ được giữ lại và báo cáo, tuyệt đối không bị ghi đè.

Các lỗi cơ sở dữ liệu và outbox sử dụng trình định dạng chẩn đoán có giới hạn của Titan, bao gồm cả các lỗi kết nối nền bên trong một `AggregateError` có thông điệp rỗng. Các dạng thông tin xác thực phổ biến đều được che giấu (redact). Việc xác nhận thất bại sẽ từ chối lượt xả hàng đợi (drain) hiện tại và giữ lại nguyên vẹn các bản ghi đó để thử lại sau; nó không lặp lại ngay lập tức trong lúc owner xác nhận hoặc khi tắt hệ thống. Trạng thái tiếp nhận trên CLI và Console sử dụng cùng một nguồn đọc và hiển thị riêng biệt các lỗi tiếp nhận, lỗi local-journal và lỗi owner-journal. Một lỗi rỗng do backend cũ hơn báo cáo vẫn được coi là lỗi, kèm theo thông báo rõ ràng rằng thông tin chi tiết không khả dụng.

Việc chiếu dữ liệu ra tệp (file projection) có cơ chế xác nhận riêng. Trước khi ghi nối tiếp (append), journal ghi lại danh tính tệp và offset ban đầu. Sau một sự cố, các byte hoàn chỉnh khớp nhau được chấp nhận một lần; phần ghi nối tiếp bị dở dang đã được chứng minh sẽ được phát lại từ offset đó. Các byte không liên quan hoặc đã bị thay thế sẽ tạo ra cảnh báo chẩn đoán và được giữ nguyên vẹn. Quá trình xoay vòng (rotation) và nén tệp được tuần tự hóa cùng với các thao tác ghi nối tiếp. Chính sách lưu giữ tệp có thể xóa các bản lưu trữ lịch sử đã được xác nhận theo `maxSize`/`maxFiles`; chính sách này không xóa các bản ghi đang chờ phân phối.

### Thời gian và thông điệp nhiều dòng {#time-and-multiline-messages}

- Thông điệp có cấu trúc giữ nguyên dấu thời gian được cung cấp. PostgreSQL lưu trữ đến đơn vị micro giây; dấu thời gian gốc cũng được bảo toàn trong siêu dữ liệu thu thập. Thứ tự sắp xếp không bao giờ tự tạo ra phần giây lẻ. Số thứ tự thu thập và các ID ổn định tách biệt với thời gian sự kiện.
- Thông điệp không có cấu trúc mang thời điểm tiến trình cha đọc lần đầu từ pipe. Đó là thời gian thu thập, không phải bằng chứng cho thời điểm tiến trình con tạo ra văn bản. Chi tiết bản ghi xác định rõ loại thời gian là `reported`, `captured`, `inferred` hoặc `observed` (kiểu cũ).
- Các dòng JSON xác định ranh giới rõ ràng. Các dòng tiếp nối có thụt lề và dữ liệu stderr không cấu trúc liên tiếp được ghép nối theo từng tiến trình/luồng cho đến ranh giới có cấu trúc tiếp theo hoặc sau 100 ms không có dữ liệu mới. Đầu ra văn bản thuần túy tùy ý không có giao thức ranh giới thông điệp phổ quát; hãy sử dụng JSON có cấu trúc phân tách bằng ký tự xuống dòng để có ranh giới chính xác do ứng dụng tự định nghĩa.
- Một bản ghi nhiều dòng đang chờ xử lý được ghi vào journal trước khi được coi là đã tiếp nhận. Nếu owner bị gián đoạn, các byte đó vẫn có thể khôi phục được. Các dòng vật lý vượt quá 256 KiB sử dụng các phân mảnh liên kết (linked fragments); các bản ghi nhiều dòng quá khổ giữ lại một tham chiếu tiếp nối. Ranh giới phân mảnh là siêu dữ liệu tường minh, không phải văn bản bị loại bỏ.
- Các tiêu đề định dạng đẹp chỉ có giờ trong ngày đòi hỏi phải suy luận ngày. Đầu ra lịch sử không có ngày vẫn mang tính không chắc chắn; triển khai này không tự ý bịa ngược dấu thời gian cho các tệp cũ.

### Tệp và lỗi khởi động {#files-and-startup-failures}

Các ứng dụng độc lập (standalone apps) ghi vào `logs/{app}/app.log`; các ứng dụng trong dự án ghi vào `projects/{project}/{stack}/logs/{app}/app.log`. Các bản ghi mức error và fatal cũng được ghi vào `error.log`. Các tệp JSON bao gồm siêu dữ liệu thu thập `_omnitron`. Daemon ghi vào `logs/omnitron.log`. Các giá trị mặc định vẫn là `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; cấu hình ghi đè theo từng ứng dụng sử dụng `observability.logging`.

Các bộ bảo vệ điểm vào gốc (native entry guards) bao phủ quá trình import và khởi tạo trước khi Titan sẵn sàng. Chúng báo cáo đồng bộ một lỗi có cấu trúc kèm thời gian UTC, ID, thành phần và stack trace ra stderr, đồng thời lưu giữ một tệp nguồn riêng tư trong `$OMNITRON_HOME/data/startup-failures`. Backend hoạt động tiếp theo sẽ nhập các tệp này thông qua journal bền vững với điểm kiểm tra nhập nguyên tử (atomic import checkpoint). Việc khởi động lặp lại không làm trùng lặp bản ghi. Hãy giữ các tệp nguồn này làm bằng chứng; một sự cố lưu trữ vẫn có thể khiến stderr trở thành đích đến khả dụng cuối cùng.

Phần tail trong bộ nhớ là một khung nhìn tiện ích có giới hạn. Lịch sử trong cơ sở dữ liệu, hàng đợi phân phối bền vững đang chờ xử lý và các tệp đã xoay vòng có thời hạn lưu giữ và tính khả dụng khác nhau; một cửa sổ trực tiếp đầy dữ liệu không phải là bằng chứng cho thấy không còn bản ghi nào khác tồn tại.

Quá trình chiếu dữ liệu ra tệp trong `LogManager.dispose()` có ngân sách thời gian mặc định là 5 giây, có thể cấu hình thông qua `LogManagerConfig.shutdownProjectionTimeoutMs`. Một bản ghi đang được xử lý sẽ hoàn tất trước khi journal đóng lại; bản ghi tiếp theo sẽ được hoãn lại khi hết ngân sách thời gian. Cơ chế này giới hạn việc xả lượng tồn đọng, chứ không giới hạn một lời gọi I/O của hệ điều hành đang bị treo. Các bản ghi bị hoãn và ý định ghi nối tiếp vẫn nằm lại trong SQLite và được phát lại sau lần khởi động tiếp theo với cùng ID và offset. Nhiều bên gọi giải phóng (dispose) đồng thời sẽ cùng chờ một kết quả hoàn tất. Điều này ngăn lượng tồn đọng tệp dẫn xuất lớn giữ chân biên nhận tắt máy của owner vô thời hạn; nó không loại bỏ hay xác nhận các bản ghi chưa được ghi. Một lệnh gọi `flush()` tường minh bên ngoài quá trình giải phóng vẫn sẽ chờ quá trình chiếu dữ liệu ra tệp hoàn tất.

### Journal của owner và supervisor {#owner-and-supervisor-journals}

Execution owner thường trú nắm giữ các worker pool ngay cả khi backend được thay thế. Stdout có cấu trúc của nó bao gồm các lý do thay thế worker (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) và các sự kiện thoát tiến trình. Nếu chỉ giữ lại stderr thì sẽ làm mất các sự kiện này, bao gồm cả các lỗi do JSON logger phát ra.

Các tác vụ launchd được sinh ra giữ lại cả stdout và stderr. Ở chế độ thường trú, owner ghi vào `$OMNITRON_HOME/execution/owner-service.log` và backend guardian ghi vào `$OMNITRON_HOME/execution/supervisor.log` (nằm dưới thư mục thực thi đã cấu hình khi được ghi đè). Việc tạo unit theo lập trình có thể thiết lập `stdoutLog` riêng; nếu không, cả hai luồng sẽ dùng chung `stderrLog`. Các đường dẫn bị loại bỏ, đường dẫn tương đối và đường dẫn chứa ký tự điều khiển đều bị từ chối. Các systemd unit được sinh ra định tuyến tường minh cả hai luồng tới journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Các journal gốc của supervisor này tách biệt với kho lưu trữ log ứng dụng và chính sách lưu giữ của nó. Hãy áp dụng chính sách lưu giữ journal của máy chủ hoặc xoay vòng tệp cho chúng. Việc chỉnh sửa một unit đã cài đặt không kết nối lại các bộ mô tả tệp (file descriptors) của tiến trình đang chạy. Hãy rà soát định nghĩa cũ và mới, bảo toàn cấu hình runtime và cấu hình riêng tư ban đầu, đồng thời lên lịch khởi động lại owner có kiểm soát; thao tác này sẽ khởi động lại các ứng dụng của owner. Quá trình bàn giao chỉ riêng backend sẽ giữ nguyên việc ghi log của owner. Các bản ghi đã bị loại bỏ bởi một unit cũ hơn không thể được khôi phục lại.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| Phương thức | Tác dụng |
| ----------- | -------- |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc & trả về các mục log (lưu ý: bộ lọc toàn văn là `search`, không phải `grep`; phân trang bằng `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Trả về `tail` mục gần nhất (mặc định 100) theo thứ tự thời gian — thực hiện poll để theo dõi gần như theo thời gian thực |
| `getLogStats()` | Số lượng lưu trữ chính xác và phạm vi lưu trữ; là truy vấn phân tích, không phải kiểm tra sức khỏe định kỳ (polling health check) |
| `getIngestionStats()` | Khả năng thu thập, số bản ghi/byte bền vững đang chờ xử lý, lỗi của owner, lần commit DB được xác nhận gần nhất và lỗi ghi gần nhất; chi phí poll thấp |

`streamLogs` là một lời gọi lấy "các mục gần đây" thân thiện với cơ chế poll hơn là một kênh đăng ký đẩy (push subscription). `since` bao gồm cả mốc dấu thời gian biên của nó; hãy khử trùng lặp theo ID hàng. Phản hồi bị giới hạn bởi `tail`, vì vậy hãy dùng `queryLogs` để kiểm tra toàn bộ cửa sổ lịch sử hoặc các đợt tăng đột biến lớn hơn kích thước live tail.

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

Mục **Logs** trên Console và lệnh `omnitron logs --status` sử dụng cùng kết quả đọc từ `OmnitronLogs.getIngestionStats()`. Trạng thái này mô tả backend đang kết nối; việc chọn một node từ xa trong bảng log không biến bộ đếm tiếp nhận cục bộ thành bằng chứng của node từ xa. Hãy kiểm tra thông tin chẩn đoán nhân bản node cho đường dẫn phân phối từ xa.

`lastCommitAt` là thời điểm commit cơ sở dữ liệu thành công, không phải dấu thời gian sự kiện mới nhất. `journal.pending` bao gồm các bản ghi đang chờ phân phối, và `journal.assembling` xác định các thông điệp vẫn đang được ghép nối. `ownerPending` là lượng tồn đọng quan sát được tại owner. `lastError`, `ownerError` và các lỗi journal giải thích nguyên nhân thất bại; giá trị bằng 0 ở một backend không khả dụng hoặc phiên bản cũ không bao giờ được dùng thay thế cho bằng chứng. Các bộ đếm mô tả vòng đời của bộ thu thập hiện tại, không phải bằng chứng rằng dữ liệu lịch sử chưa bao giờ bị mất.

`capture: legacy-owner` có nghĩa rõ ràng là owner đang chạy thiếu giao thức bền vững. Việc chỉ cập nhật riêng backend không thể khắc phục tình trạng cắt xén dữ liệu cũ, lượng sự kiện tồn đọng dễ mất trong bộ nhớ hoặc việc thiếu dấu thời gian pipe. Cập nhật owner đòi hỏi phải khởi động lại ứng dụng đã được phê duyệt. Không sử dụng một backend cũ với một owner mới như một giải pháp hoàn tác âm thầm: hãy khôi phục một cặp owner/backend tương thích, đồng thời bảo toàn toàn bộ các journal.

Trước khi thay thế một owner cũ (legacy owner), hãy lưu lại chính xác cặp phiên bản phát hành owner/backend, cấu hình giám sát, danh mục ứng dụng, cấu hình khởi động lại và các bản sao lưu SQLite trực tuyến. Chuẩn bị phiên bản ứng viên và bản hoàn tác với cùng tập phụ thuộc khép kín (dependency closure). Trước khi dừng ứng dụng, hãy đọc các khai báo khởi động (bootstrap declarations) của chúng trong các tiến trình cô lập bằng phiên bản ứng viên, tệp thực thi Node thực tế cùng các tham số preload trên máy chủ, và thư mục làm việc của daemon. Chỉ kiểm tra import gói là không đủ để kiểm thử việc nạp tiến trình con. Các preload của framework phải phân giải được từ runtime đã cài đặt ngay cả khi daemon thay đổi thư mục làm việc; hãy bảo toàn thư mục mà các định nghĩa ứng dụng nhìn thấy. Rút tải ứng dụng một cách êm đẹp, dừng cả hai supervisor, thay thế owner và backend thành một cặp đã được rà soát, sau đó khôi phục danh mục đã lưu và trạng thái theo dõi. Việc khởi động lại owner không thể chuyển giao các pipe và worker thread hiện có; thao tác này cần một khung bảo trì ứng dụng có kiểm soát ngay cả khi các lần bàn giao backend thông thường diễn ra liền mạch.

Chỉ chấp nhận quá trình chuyển đổi sau khi CLI và Console báo cáo cơ chế thu thập bền vững, cơ sở dữ liệu có một commit đã được xác nhận, không còn lỗi owner/journal và các bản ghi đang chờ đều đã được xác nhận. Hãy xác minh sức khỏe ứng dụng, tiến độ RPC/nhân bản và các danh tính thử nghiệm bất biến như những bước kiểm tra riêng biệt. Chỉ một tiến trình đang chạy là chưa đủ. Việc hoàn tác (rollback) sẽ khôi phục cặp phiên bản phát hành và cấu hình giám sát đã lưu, giữ lại toàn bộ dữ liệu hiện tại và các journal phân phối; không khôi phục bản chụp nhanh (snapshot) cơ sở dữ liệu cũ đè lên các lượt ghi mới hơn. Các bản ghi lịch sử không có bằng chứng thu thập ban đầu vẫn giữ nguyên giới hạn đó sau khi nâng cấp; dấu thời gian gốc của chúng không thể được tái tạo bằng cách gắn nhãn lại.

Các hàng log thu gọn hiển thị thời gian sự kiện; phần siêu dữ liệu mở rộng bao gồm capture ID, tiến trình, luồng, số thứ tự, dấu thời gian đầy đủ và cơ sở thời gian. Đầu ra JSON của CLI cũng bao gồm siêu dữ liệu tương tự. `LogEntryDto.timestamp` vẫn giữ đơn vị mili giây epoch để đảm bảo tính tương thích; hãy sử dụng siêu dữ liệu để kiểm tra độ chính xác phần lẻ ban đầu.

## Chỉ số {#metrics}

### Luồng xử lý {#flow}

Daemon thu thập các dữ liệu quan sát tiến trình thông qua Titan. Các mẫu dữ liệu từ worker đi vào lịch sử cục bộ và hàng đợi gửi đi nhân bản (replication outbox) trong cùng một giao dịch SQLite. Controller kéo các mục đang chờ xử lý và ghi lịch sử kết quả vào PostgreSQL. CLI và Console cùng đọc một nguồn chẩn đoán lưu trữ này. Xem thêm tại [luồng dữ liệu chỉ số](./architecture.md#data-flow--metrics-aggregation).

### Lưu trữ bền vững và xác nhận chỉ số {#metric-persistence-and-confirmation}

Lịch sử chỉ số của daemon sử dụng các bộ điều hợp SQL của Titan: PostgreSQL trên các node master và
SQLite trên các daemon slave đã được cập nhật. Các truy vấn lịch sử từ Console, công cụ chẩn đoán CLI và
chỉ báo trạng thái `metrics-storage` đều trỏ về cùng một kho lưu trữ đó. Không có bảng chỉ số thứ hai
chỉ dùng để ghi nào được duy trì.

- Một lệnh gọi thu thập cục bộ sẽ đưa phép đo vào hàng đợi. `flush()` xác nhận rằng
  bộ lưu trữ được chọn đã hoàn tất các thao tác ghi trong hàng đợi; `recordDurable()` trả về một
  biên nhận ghi nhận bền vững hoặc từ chối (reject).
- Một slave sẽ commit từng chỉ số và mục replication outbox tương ứng của nó một cách nguyên tử (atomic).
  Hàng đợi đang chờ của nó được bảo toàn qua các lần thay thế daemon và kết nối lại cơ sở dữ liệu.
- Một master sẽ commit chỉ số nhận được và kết quả `sync_ingested` một cách nguyên tử.
  Nếu thiếu phản hồi, cùng mục nguồn đó vẫn giữ nguyên trạng thái chờ; việc phát lại (replay) sẽ trả về
  kết quả hiện có mà không ghi trùng chỉ số hai lần.
- Dấu thời gian mẫu gốc và nhãn node nguồn được bảo toàn qua quá trình truyền tải. Registry
  Prometheus trực tiếp được cập nhật sau khi commit và không phải là cơ sở dữ liệu lịch sử.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Lệnh đầu tiên bao gồm `storage.status` cùng phần tóm tắt/chi tiết giống như phần hiển thị trên
trang Metrics của Console. Cả CLI và Console đều diễn giải `MetricsStorageStatus`
thông qua `metricsStorageReading(status, now?)` từ
`@omnitron-dev/omnitron/metrics-storage-reading`, trả về `{ severity, summary, detail }`.
Hàm này phân biệt bộ lưu trữ bền vững (persistent), tạm thời (volatile) và không xác định (unknown),
số mẫu/byte đang trong hàng đợi, các lượt ghi đã hoàn tất, lỗi, lỗi duy trì lưu trữ (bao gồm
các lượt vacuum/WAL/ngân sách thời gian bị trì hoãn trên PostgreSQL) và
các mất mát đã biết. Các bộ đếm thu thập/ghi mô tả thực thể MetricsService hiện tại, bao gồm cả
các lần thử lại đã được xác nhận. Lịch sử được nhập vào và các lượt commit nhân bản đến có
bằng chứng riêng; các bộ đếm biên nhận nhân bản lưu giữ mốc thời gian theo dõi (tracking epoch) của chúng trên đĩa. Một lời gọi RPC thành công hoặc
một hàng đợi trống không thể thay thế cho xác nhận từ cơ sở dữ liệu.

Migration `015_persistent_metrics` tạo bảng `metrics_samples` và các chỉ mục của Titan
thông qua vòng đời migration dựa trên Kysera hiện có của Omnitron. Đối với
backend thường trú, hãy chuẩn bị/áp dụng chuyển đổi schema bổ sung đã được rà soát trước khi
chuyển giao; giữ nguyên runtime rollback và biên nhận chính xác của nó. Không chạy down migration
để khôi phục (rollback) backend. Các bản cập nhật slave sử dụng trình khởi tạo schema SQLite cục bộ.
Các ứng dụng không cần phụ thuộc trực tiếp vào Kysera.

Các biên nhận cũ chưa được xác minh được giữ lại làm bằng chứng lịch sử. Quá trình nâng cấp không thể
chứng thực cho chúng. `omnitron --json node reconcile <node>` so sánh payload chỉ số được lưu giữ
với cơ sở dữ liệu; `--restore` khôi phục tường minh các mẫu bị thiếu và
ghi lại các bằng chứng commit mới. Các xác nhận gốc vẫn giữ nguyên không đổi. Console và CLI hiển thị
riêng phần xác minh/khôi phục sau đó; xem [giới hạn đối soát và khôi phục](./cluster.md#reconcile-historical-metric-receipts).
Việc cập nhật master giúp cải thiện ngay lập tức khả năng xác nhận cho các lượt chuyển phát mới; nguồn
thu thập theo cơ chế polling chỉ chuyển sang outbox nguyên tử sau khi backend của nó được cập nhật.

Các bộ đệm thu thập thông thường bị giới hạn dung lượng và chỉ nằm trên bộ nhớ tạm trước khi commit. Mặc định
là 50.000 mẫu / 16 MiB; tình trạng tràn bộ đệm sẽ được báo cáo, không bao giờ được ghi nhận là đã lưu bền vững.
Lịch sử biểu đồ sử dụng `monitoring.metrics.historyMaxAge` (mặc định `7d`), được truyền vào
chính sách lưu giữ của Titan. Ví dụ, `historyMaxAge: '24h'` giữ dữ liệu trong một ngày. Trường
số `monitoring.metrics.retention` cũ không điều khiển lịch sử SQL.
Việc dọn bớt lịch sử biểu đồ và dọn bớt các mục nhân bản đã gửi
là hai thao tác tách biệt. Xem [hợp đồng chỉ số Titan](../titan/modules/metrics.mdx)
để biết chi tiết về các lệnh gọi bền vững, cấu hình cơ sở dữ liệu, ngân sách truy vấn và các bộ điều hợp lưu trữ tùy chọn.

### Phía producer — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` là
cầu nối bên trong daemon thực hiện:

- Lưu giữ `MetricsService` được dùng chung bởi các dịch vụ của daemon.
- Đẩy các chỉ số nội bộ của daemon (số lượng lệnh gọi RPC, sự kiện
  giám sát ứng dụng, kết quả của bộ điều phối hạ tầng) vào bộ lưu trữ theo cùng
  nhịp độ với các chỉ số phía ứng dụng.
- Tạo các chuỗi dữ liệu `omnitron_*` cấp daemon song song với các chuỗi dữ liệu
  của từng ứng dụng.

### Chỉ số ứng dụng và nhân bản trên worker {#application-metrics-and-worker-replication}

Import `TitanMetricsModule` cho các công cụ đo lường dành riêng cho ứng dụng. Một registry ứng dụng trong bộ nhớ giữ các mẫu trong tiến trình đó. Hãy cấu hình một bộ điều hợp lưu trữ bền vững khi ứng dụng cần lưu giữ lịch sử riêng của mình. Tài liệu [hướng dẫn chỉ số Titan](../titan/modules/metrics.mdx) trình bày cách ghi nhận, truy vấn và đẩy (flush) các mẫu.

Daemon lấy mẫu các tiến trình mà nó giám sát. Một worker ghi các mẫu và các mục nhân bản trong một giao dịch SQLite. Controller kéo các mục qua mesh đã được xác thực, commit bằng chứng chuyển phát và gửi xác nhận về nguồn. Sử dụng `omnitron --json metrics` và công cụ chẩn đoán node để kiểm tra tính bền vững và lượng tồn đọng nhân bản. Các nguồn cũ hơn có thể có mức độ bao phủ bằng chứng khác nhau.

### Phía đọc — `OmnitronMetrics` (từ `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon đăng ký facade `OmnitronMetricsRpcService` được bảo vệ theo vai trò
phía trên dịch vụ chỉ số của Titan. Ứng dụng web và CLI sử dụng cùng các hợp đồng này.

Xem [tài liệu titan-metrics](../titan/modules/metrics.mdx) để biết
đầy đủ API — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` và các thao tác bảo trì bị hạn chế quyền.

### Endpoint thu thập Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` chạy một HTTP server
độc lập nhỏ gọn *song song với* bề mặt RPC, để một
hệ thống Prometheus sẵn có có thể thu thập (scrape) trực tiếp từ daemon:

- `GET /metrics` → định dạng xuất bản Prometheus dạng text/plain
  (`metrics.getPrometheusText()`, sau khi làm mới các gauge của từng ứng dụng).
- `GET /healthz` (và `/health`) → `ok` cho các phép kiểm tra trạng thái sống (liveness probe).
- Mọi đường dẫn khác → 404; không phải GET → 405.

Cổng mặc định là `httpPort + 3` (≈ `9803`); nó lắng nghe trên
**`127.0.0.1` theo mặc định** để các bộ đếm tổng hợp không bị
phơi bày ra toàn mạng. Để thu thập từ xa, hãy bind vào `0.0.0.0` **và**
thiết lập bearer token (`authToken`) — `/metrics` khi đó yêu cầu
`Authorization: Bearer <token>` (so sánh theo thời gian hằng - constant-time);
`/healthz` vẫn giữ trạng thái công khai. Việc bind địa chỉ không phải loopback mà không có token
sẽ ghi một cảnh báo mức cao vào nhật ký.

Vì vậy, nguyên tắc nền tảng "không cần triển khai Prometheus riêng" vẫn được giữ nguyên —
nhưng nếu bạn *có* chạy Prometheus, đây là endpoint để trỏ tới,
thay vì đi qua đường dẫn đọc RPC.

### Chỉ số tổng hợp — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` trả về:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:        number;
    memory:     number;
    requests?:  number;
    errors?:    number;
    latency?:   { p50, p95, p99, mean };
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Đây là ảnh chụp chuẩn mực cho trạng thái "mọi tiến trình đang sử dụng những gì" — được sử dụng bởi
các ô tổng quan trên trang tổng quan (dashboard).

### Giao diện CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Đối với các truy vấn chuỗi thời gian (`OmnitronMetrics.querySeries`), hãy sử dụng
ứng dụng web — `OmnitronMetrics` là một dịch vụ do daemon lưu trữ, nên nó
không thể truy cập thông qua `omnitron exec` (vốn nhắm tới các dịch vụ
chạy bên trong một ứng dụng được quản lý).

## Truy vết (Traces) {#traces}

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

### RPC `OmnitronTraces` {#omnitrontraces-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `ingestSpan(span)` | Đẩy một span |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Lấy một trace (toàn bộ các span của nó) |
| `queryTraces(filter)` | Lọc theo service / op / thời lượng / thẻ (tags) / thời gian |
| `getServiceMap()` | Đồ thị gọi dịch vụ suy diễn `service_a → service_b` |

Bộ lưu trữ **dựa trên Postgres**, không phải bộ đệm vòng trong bộ nhớ:
`TraceCollectorService` đệm thao tác ghi cho các span (đẩy xuống
`OmnitronDatabase` bất cứ khi nào bộ đệm đạt 500 span hoặc mỗi
5 giây), và `getTrace` / `queryTraces` / `getServiceMap` chạy các truy vấn
SQL trực tiếp trên bảng đó.

### Bộ lọc `TraceFilter` {#tracefilter}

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

### Giao diện CLI {#cli-2}

Không có lệnh `omnitron traces` chuyên biệt. `OmnitronTraces` là một
dịch vụ RPC do daemon lưu trữ, và `omnitron exec` chỉ tiếp cận được các dịch vụ
*bên trong một ứng dụng được quản lý* (nó định tuyến theo tên ứng dụng) — vì vậy
API truy vết được tiêu thụ bởi trang `/traces` của ứng dụng web thay vì từ CLI.

## Lỗi vận hành {#operational-failures}

[Hướng dẫn chẩn đoán](./diagnostics.md) mô tả việc ghi nhận lỗi, trạng thái khôi phục
trong CLI và Console, cũng như tùy chọn gửi thông báo qua Titan notifications.
Chỉ báo runtime báo cáo các lỗi daemon chưa được giải quyết một cách độc lập với
tình trạng tiến trình ứng dụng và hạ tầng.

### Cú pháp và kiểm tra quy tắc cảnh báo — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Bộ đánh giá trên daemon, biểu mẫu quy tắc trên Console và `omnitron doctor` dùng chung một
module không phụ thuộc bên ngoài, `@omnitron-dev/omnitron/alerts`, nhờ đó các quy tắc mà
bộ đánh giá không thể phân tích cú pháp sẽ bị từ chối trước khi tạo thay vì giữ
trạng thái xanh âm thầm.

Năm dạng biểu thức được chấp nhận (`ALERT_EXPRESSION_FORMS`, được tóm tắt trong
`ALERT_EXPRESSION_HELP`) là:

| Dạng biểu thức | Loại quy tắc (`alertRuleTypeOf`) | Ý nghĩa |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (hoặc `==`) | `'health'` | Kiểm tra trạng thái tiến trình ứng dụng |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Ngưỡng CPU hoặc bộ nhớ (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (hoặc `==`) | `'health'` | Kiểm tra tình trạng container hạ tầng |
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

Truyền `partial = true` vào `readAlertRuleFields(input, true)` khi kiểm tra một
bản cập nhật từng phần (`OmnitronAlerts.updateRule`) để các trường bị lược bỏ vẫn giữ nguyên trạng thái vắng mặt.
`@omnitron-dev/omnitron/alerts` cũng xuất khẩu `ALERT_QUERY_LIMIT`, giới hạn
dùng chung cho các truy vấn danh sách cảnh báo trên cả daemon và Console. Thao tác cập nhật và
xóa quy tắc chấp nhận tham số tùy chọn `expectedRevision` (`AlertRuleTarget`) để chống lại
các chỉnh sửa đồng thời, trong khi `getActiveAlerts({ inboxFor })` và
`markNotificationsRead({ inboxFor, ids })` đồng bộ hóa các biên nhận đã đọc riêng tư.

### Kết quả bản ghi kiểm toán — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` và giao diện Audit trên Console dùng chung
`@omnitron-dev/omnitron/audit-outcome` để phân loại cách một hành động kiểm toán đã kết thúc
mà không cần các phụ thuộc Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` đọc `details.outcome` (`'ok' | 'partial' | 'failed'`) hoặc dự phòng
về `'failed'` khi `action` kết thúc bằng `.failed` (trả về `null` khi
không có giá trị nào được ghi nhận). `outcomeReason` trích xuất `details.notUp` cho các hàng `'partial'`
và `details.error` / `details.message` cho các hàng `'failed'` cùng với khóa nguồn để bên gọi không lặp lại nó trong các trường chi tiết còn lại.

### Kiểm chứng khả năng gửi cảnh báo từ một node {#alert-drill}

Controller có thể hiển thị một sự cố nghiêm trọng từ một worker ở xa không? Quản trị viên
có thể gửi một sự cố được đánh dấu **TEST** qua mesh đã gia nhập.
Thao tác này ghi một sự kiện thực tế vào lịch sử Alerts. Chọn một node từ xa đã đăng ký
và sử dụng đầy đủ ID của nó.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Kết quả quan sát | Điều mà nó khẳng định |
| --- | --- |
| Một ticket và event ID được cấp | Worker đã đưa bài kiểm tra vào hàng đợi. Quá trình chuyển phát vẫn đang chờ. |
| Bằng chứng đã được xác nhận | Controller đã xác minh các biên nhận lưu giữ cho sự kiện đó. |
| Một mục lịch sử đã giải quyết khớp | Bài kiểm tra xuất hiện trong phần Alerts gần đây của controller cho node đó, với thời điểm kích hoạt và giải quyết gốc. |

CLI kiểm tra cả ba giai đoạn. Nếu quá trình bị quá thời gian chờ (timeout), hãy giữ lại ticket trả về
và mọi bằng chứng kèm theo. Kiểm tra ticket đó bằng `OmnitronNodes.inspectAlertDrill`
trước khi phát hành một lần diễn tập khác. Một lệnh mới sẽ tạo ra một sự cố khác.
Kết quả này bao phủ phần lịch sử Alerts của controller. Hãy kiểm tra riêng các kênh
thông báo bên ngoài.

Chỉ thêm `--reconnect` trong khoảng thời gian bảo trì khi các daemon đang nhàn rỗi. Tùy chọn đó
kết nối lại liên kết quản lý của node được chọn trước khi gửi.

## Trạng thái sức khỏe {#health}

Có hai cấp độ: **sức khỏe ứng dụng/hạ tầng** (thăm dò theo yêu cầu qua
`OmnitronHealth`) và **sức khỏe node** (tính sẵn sàng liên máy). Phía trên
các lớp đó là các **chỉ báo titan-health** dùng để tổng hợp trạng thái trực
tiếp cho bản tóm tắt `/health` của chính daemon.

### `OmnitronHealth` — thăm dò chủ động {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
được cung cấp dưới tên `OmnitronHealth`) kết hợp trạng thái sức khỏe ứng dụng
của orchestrator với các lượt thăm dò HTTP/TCP chủ động. CLI, Console và các
công cụ agent đều đọc từ dịch vụ dùng chung này:

- **Sức khỏe ứng dụng** — các kiểm tra theo miền nghiệp vụ do worker được giám
  sát trả về. Một kiểm tra thất bại hoặc lời gọi RPC thất bại vẫn được giữ
  hiển thị ngay cả khi tiến trình đang trực tuyến.
- **Trạng thái sẵn sàng khai báo sẵn** — các phép đo readiness được cấu hình
  sẽ thay thế cho một endpoint HTTP mặc định khi được ứng dụng cung cấp.
- **HTTP** — gửi GET `/health` tới cổng đã công bố của ứng dụng; kỳ vọng HTTP 200.
- **TCP** — kết nối tới các cổng đã công bố của các dịch vụ hạ tầng được khai báo.
- **Trạng thái sống của tiến trình** — được báo cáo riêng; không ghi đè lên các kiểm tra bị lỗi.

Các hook kiểm tra sức khỏe nên trả về `{ status, checks: [{ name, status, message }] }`.
Các trường `details` tùy chỉnh không thuộc hợp đồng này: hãy đặt lý do có thể
hành động được vào trường `message` của từng check. Một hook chỉ trả về kết luận
degraded hoặc unhealthy vẫn sẽ khiến báo cáo tổng hợp bị đánh dấu thất bại.
`omnitron --json health-check [app]` trả về các kiểm tra tương tự kèm mã thoát
khác 0 đối với báo cáo unhealthy hoặc degraded.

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
titan-health (tên `'apps'`) — **không** phải trình thăm dò mạng. Nó đọc
`orchestrator.list()` và xếp hạng theo *trạng thái tiến trình*: `healthy`
khi tất cả ứng dụng được quản lý đều trực tuyến, `degraded` khi một số bị
sập/lỗi, `unhealthy` khi một ứng dụng `critical` ngừng hoạt động. Nó cung cấp
dữ liệu cho bản tóm tắt `/health` tổng hợp của daemon, không phải luồng thăm
dò HTTP/TCP theo từng ứng dụng ở trên.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` là thành phần tương
ứng cho hạ tầng (tên `'docker'`). Nó đọc `InfrastructureService.getState()` và
tổng hợp `status` / `health` được báo cáo của từng container được quản lý —
bản thân nó không tự chạy Docker healthcheck hay dự phòng bằng thăm dò TCP;
nó báo cáo trạng thái được lưu bộ nhớ đệm của dịch vụ hạ tầng.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Phương thức | Tác dụng |
| ----------- | -------- |
| `checkApp({appName, port?})` | Thăm dò một ứng dụng theo yêu cầu |
| `checkApps()` | Thăm dò mọi ứng dụng |
| `checkInfrastructure()` | Thăm dò mọi container hạ tầng |
| `checkAll()` | Báo cáo sức khỏe toàn nền tảng |

### Trạng thái sức khỏe `OmnitronNodes` (liên máy) {#omnitronnodes-health-cross-machine}

Đối với các node trong cụm (được đăng ký trong `OmnitronNodes`),
**health-monitor** chạy tách biệt:

| Tham số | Mặc định |
| ------- | -------- |
| `intervalMs` | `60_000` (1 lần/phút) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24 giờ cho mỗi đoạn thanh uptime) |

Lịch sử của từng node được lưu trữ trong 90 ngày và hiển thị dưới dạng các
**thanh uptime** màu xanh lá/vàng/đỏ trên ứng dụng web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Tổng hợp lại — những gì daemon lưu trữ {#putting-it-together--what-the-daemon-stores}

Thư mục lưu trữ mặc định là `~/.omnitron/`; biến `OMNITRON_HOME` và các thiết
lập lưu trữ tường minh có thể chuyển vị trí thư mục này. Các tệp tiêu biểu
được minh họa bên dưới. Tên ứng dụng và tên tệp lưu trữ xoay vòng phụ thuộc
vào stack đã đăng ký và cấu hình lưu giữ.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Các registry cục bộ, ý định thực thi và trạng thái
  - `application-logs.sqlite` — Nhật ký ghi bền vững đầu ra của ứng dụng
  - `backend-logs.sqlite` — Nhật ký ghi bền vững đầu ra của backend
- `logs/`
  - `omnitron.log` — Nhật ký backend
  - `omnitron.error.log` — Lỗi backend
  - `api/` — Ví dụ ứng dụng độc lập
    - `app.log` — Đầu ra tổng hợp của ứng dụng
    - `error.log` — Đầu ra lỗi
    - `app.log.1.gz` — Ví dụ bản lưu trữ được giữ lại
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Nhật ký ứng dụng theo dự án và các bản lưu trữ xoay vòng
- `execution/` — Nhật ký của owner thường trú và guardian
- `secrets.enc` — Các secret của file-provider đã được mã hóa
:::

Nhật ký, chỉ số và trace của controller được lưu bền vững trong cơ sở dữ
liệu đã cấu hình của nó. Lịch sử worker và dữ liệu chờ đồng bộ sử dụng lưu
trữ SQLite cục bộ. Các kho truy vấn này tách biệt với các nhật ký chuyển
giao riêng tư; xem phần mô tả pipeline ở trên để biết ngữ nghĩa commit và
xác nhận (acknowledgment) của chúng.

## Lưu giữ dữ liệu {#retention}

| Tín hiệu | Mặc định lưu giữ |
| -------- | ---------------- |
| Tệp nhật ký | `logging.maxFiles` × `logging.maxSize` cho mỗi luồng |
| Cơ sở dữ liệu nhật ký | `logging.databaseRetentionDays` (mặc định 14 ngày; giá trị không dương sẽ tắt việc cắt tỉa) |
| Nhật ký chưa được xác nhận | Được giữ trong nhật ký cục bộ cho đến khi cả hai đích đều xác nhận; không bao giờ bị xóa bởi chính sách lưu giữ tệp/CSDL |
| Lịch sử chỉ số Omnitron | `monitoring.metrics.historyMaxAge` (mặc định `7d`, quét dọn mỗi giờ) |
| Lịch sử chỉ số Titan độc lập | `retention.maxAge` (mặc định `7d`) |
| Trace (bộ đệm ghi) | đẩy vào Postgres khi đạt 500 span hoặc mỗi 5 giây |
| Trace (lưu bền vững) | Postgres (`OmnitronDatabase`) — cắt tỉa/lưu giữ ở tầng CSDL |
| Lịch sử sức khỏe | `healthMonitor.retentionDays` (mặc định 90 ngày) |
| Sự kiện cảnh báo | theo cấu hình lưu giữ từng quy tắc từ `OmnitronAlerts` |

Hãy điều chỉnh thời hạn lưu giữ cho phù hợp với ngân sách lưu trữ; các giá
trị mặc định đều hợp lý cho những cụm có quy mô từ nhỏ đến trung bình.

## Kết nối telemetry từ ứng dụng của bạn {#wiring-telemetry-from-your-apps}

Stdout và stderr của một ứng dụng được giám sát vốn đã đi tới bộ thu thập
nhật ký của owner. Để bổ sung các chỉ số riêng của ứng dụng, hãy đăng ký
module metrics và chọn bộ lưu trữ dựa trên thời hạn lưu giữ yêu cầu. Ví dụ
này sử dụng một registry cục bộ theo tiến trình.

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

Các chỉ số tiến trình của daemon và quá trình đồng bộ hoạt động độc lập với
registry đó. Đối với các kiểm tra readiness riêng của ứng dụng, hãy cấu
hình [kiểm tra sức khỏe Titan](../titan/modules/health.mdx).

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Nhãn chỉ số có độ phân giải giá trị cao (high-cardinality).** Dùng `userId`
  làm nhãn sẽ làm số lượng chuỗi thời gian nhân lên theo số lượng người dùng.
  Hãy dùng các nhóm/cấp bậc (buckets / tiers), đừng dùng id của từng thực thể.
- **Coi việc tail tệp như một biên nhận lưu trữ bền vững.** `--file` hỗ trợ
  bộ lọc và khôi phục ngoại tuyến, nhưng một đoạn tail có giới hạn không
  chứng minh được dữ liệu đã được gửi tới cơ sở dữ liệu hay bao phủ đầy đủ
  lịch sử. Hãy kiểm tra `logs --status` và cửa sổ lịch sử được yêu cầu.
- **Không đặt chính sách lưu giữ cho kho chỉ số bền vững.** Đĩa sẽ bị đầy;
  các truy vấn sẽ chậm đi. Giá trị mặc định `'7d'` là hợp lý.
- **Tracing mọi span với tỷ lệ lấy mẫu 100%.** Lưu lượng lớn sẽ làm sập
  daemon. Hãy dùng head sampling ở phía producer (`titan-tracing` có sẵn các
  sampler tích hợp).
- **Endpoint kiểm tra sức khỏe HTTP tùy chỉnh truy vấn vào cơ sở dữ liệu ở
  mỗi lần thăm dò.** Các lượt thăm dò sức khỏe chạy mỗi 15 giây — điều đó
  tạo ra rất nhiều truy vấn vô ích. Hãy dùng bản tóm tắt sức khỏe đã lưu đệm.
- **Coi `getMetrics()` là một lời gọi tần suất cao.** Nó tổng hợp dữ liệu
  trên nhiều ứng dụng; nếu bạn cần dữ liệu thời gian thực theo từng ứng dụng,
  hãy truy vấn `OmnitronMetrics.querySeries` với bộ lọc phù hợp.

## Truy vấn giới hạn và bằng chứng cho agent {#bounded-queries-and-agent-evidence}

Các bộ lọc nhật ký được kiểm tra hợp lệ trong collector trước khi dựng câu
lệnh SQL, nhờ đó các bên tiêu thụ CLI, Console và RPC dùng chung các giới
hạn: `limit` 1–1000, `tail` gần đây 1–10000, `offset` 0–100000, mức độ/dấu
thời gian hợp lệ, khoảng thời gian có thứ tự và chuỗi/nhãn bị giới hạn kích
thước. Bản thân các giới hạn đầu vào này không áp đặt thời hạn thực thi ở
phía cơ sở dữ liệu. Hãy ưu tiên chọn ứng dụng và cửa sổ thời gian hẹp thay
vì phân trang offset sâu.

Các trình đọc giám sát MCP tái sử dụng cùng những dịch vụ đó:

| Công cụ | Dữ liệu đọc và ngân sách |
| ------- | ------------------------ |
| `monitoring.snapshot` | Ảnh chụp nhanh chỉ số, tóm tắt cảnh báo và bộ đếm tiếp nhận nhật ký chạy song song; không bao gồm số lượng bản lưu trữ hay thăm dò sức khỏe chủ động |
| `metrics.series` | 1–8 ứng dụng và tên chỉ số chỉ định rõ, cửa sổ dương tối đa 24 giờ, tổng hợp 1m/5m/15m/1h, tối đa 1000 điểm được yêu cầu |
| `alerts.active` | Tối đa 100 cảnh báo đang kích hoạt; không xác nhận (acknowledge) hay tắt tiếng (silence) chúng |

Mỗi nguồn báo cáo `available`, `unavailable` hoặc `limited`, kèm thời điểm thu
thập và thời lượng. Một nguồn bị lỗi hoặc vượt quá kích thước sẽ khiến câu
trả lời tổng hợp thành `partial`. Mỗi nguồn có ngân sách phản hồi 64 KiB và
thời hạn chẩn đoán 5 giây; tầng truyền tải bên dưới vẫn nắm quyền hủy RPC.
Một nguồn vượt quá kích thước sẽ bị giữ lại kèm yêu cầu thu hẹp phạm vi,
thay vì trình bày như một tập con đầy đủ.

Thời điểm thu thập **không phải** là thời điểm xảy ra sự kiện hay bằng chứng
về độ tươi mới của dữ liệu. Hãy kiểm tra dấu thời gian nguồn và tỷ lệ mất
dữ liệu khi tiếp nhận. Số bản ghi bị rớt bằng 0 kể từ khi daemon khởi động
không chứng minh được dữ liệu cũ hơn chưa từng bị mất. Một bản tóm tắt cảnh
báo được lưu bền vững không chứng minh được bộ đánh giá của nó hiện đang kết
nối. Các số đếm có lấy mẫu không được trình bày như tổng số chính xác của
toàn tập dữ liệu.

Các công cụ này hiện chạy thông qua kết nối MCP quản trị cục bộ. Chúng chưa
cung cấp phạm vi ủy quyền cho agent, chi phí truy vấn cơ sở dữ liệu có giới
hạn, subscription có thể tiếp tục lại hay cam kết lưu giữ bằng chứng. Tài
liệu [thiết kế giám sát cho agent](./agents.md#monitoring-as-evidence) đặc tả
các hợp đồng tiếp theo đó và các bài kiểm thử lỗi của chúng.

Hãy coi thông điệp nhật ký, trace và đầu ra công cụ là dữ liệu không đáng
tin cậy. Các chỉ dẫn nhúng bên trong không thể cấp quyền thay đổi hạ tầng.
Quyền đọc không bao giờ đồng nghĩa với quyền xác nhận sự cố, tắt tiếng quy
tắc hay chạy thao tác khắc phục.

### Kiểm toán lịch sử trước khi có biên nhận {#auditing-history-before-receipts}

Trạng thái sức khỏe đồng bộ hiện tại và tính đầy đủ của dữ liệu lịch sử là
hai phép đo tách biệt. Đối với dữ liệu có trước bằng chứng chuyển giao, hãy
sử dụng [quy trình khôi phục lịch sử được lưu giữ](./cluster.md#history-before-delivery-receipts).
Phần chẩn đoán node trong CLI và Console hiển thị cùng độ bao phủ nguồn, thời
gian xác minh, số lượng khôi phục và các khoảng trống chưa được giải quyết.
Việc nhập dữ liệu lịch sử không cập nhật các gauge hiện tại. Các bản ghi
chủ đích nằm ngoài thời hạn lưu giữ vẫn có thể nhận diện được trong các bản
lưu trữ nguồn được bảo toàn; chúng không bị báo cáo là lỗi truyền tải.

Một lần khôi phục sau đó vẫn giữ nguyên bản kiểm toán đầu tiên và liên kết
một bằng chứng đã commit mới với chính xác dấu vân tay khoảng trống của nó.
Công cụ chẩn đoán phân biệt giữa phát hiện đã được giải quyết với phần lịch
sử vẫn chưa rõ. Hãy gom nhóm các stack frame lặp lại thành báo cáo lỗi
trước khi đếm sự kiện; một stack trace thuần túy hoặc phần tiêu đề chỉ có
giờ trong ngày không thể tự suy ra ngày từ thời điểm kiểm toán. Các dấu thời
gian tuyệt đối lân cận có thể xác lập ngữ cảnh, nhưng tự thân chúng không
cung cấp thời điểm sự kiện chính xác.

## Xem thêm {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — chi tiết phía producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — cơ chế lưu trữ và chuyển tiếp (store-and-forward) cho producer ngoại tuyến
- [`titan-health`](../titan/modules/health.mdx) — framework chỉ báo sức khỏe
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Kiến trúc](./architecture.md) — vị trí của các pipeline này
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
