---
sidebar_position: 10
id: "vi/omnitron/observability"
slug: "/vi/docs/omnitron/observability"
title: "Khả năng quan sát"
description: "Cách log, metric, trace và tín hiệu sức khỏe luân chuyển trong Omnitron."
locale: "vi"
canonicalId: "omnitron/observability"
canonicalSha256: "a427b6977d7e6e9b"
---

# Khả năng quan sát {#observability}

Các ứng dụng được giám sát có thể phát ra log, metric, trace và tín hiệu sức khỏe thông qua Titan và Omnitron. Những tín hiệu khả dụng phụ thuộc vào các module của ứng dụng, phần tích hợp đo lường và hệ thống lưu trữ đã cấu hình. Việc daemon đang chạy không đồng nghĩa với việc đã tích hợp đo lường đầy đủ. Cấu hình cơ sở không yêu cầu triển khai riêng Prometheus, Loki hay Tempo.

Trang này mô tả toàn bộ các pipeline đó từ đầu đến cuối để bạn biết cần điều chỉnh cấu hình nào và kiểm tra nơi lưu trữ nào khi có sự cố xảy ra.

Đã được kiểm chứng đối chiếu với `apps/omnitron/src/{observability,monitoring,services}/`.

## Bốn pipeline {#the-four-pipelines}

| Tín hiệu | Thành phần phụ trách | Lưu trữ | Giao diện truy xuất |
| ------ | ----- | ------- | -------- |
| **Logs** | Thu thập bởi Titan PM + `LogManager` + `LogCollectorService` | Journal phân phối SQLite riêng tư; tệp theo từng ứng dụng; bảng `logs` trong PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrics** | `MetricsBridge`, lưu trữ Titan và `OmnitronSync` | PostgreSQL trên controller, lịch sử SQLite và outbox trên worker | CLI và Console truy vấn `OmnitronMetrics` |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), có bộ đệm ghi | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Health** | `OmnitronHealth` (probe ứng dụng/hạ tầng) + trình giám sát sức khỏe `OmnitronNodes` (toàn cụm) | Cửa sổ trượt trong state-store / lịch sử node | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Log {#logs}

### Thu thập, lưu bền vững và phát lại {#capture-persistence-and-replay}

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

Titan PM thiết lập cơ chế thu thập đầu ra trước khi tiến trình đạt trạng thái sẵn sàng, bao gồm cả các worker được thay thế bởi một pool. Một trình đọc UTF-8 xử lý từng pipe từ lúc khởi tạo tiến trình cho đến EOF. Một lần khởi tạo thất bại không đòi hỏi phải có `WorkerHandle` tồn tại trước khi đầu ra được ghi vào bộ nhớ lưu trữ. Stdout và stderr từ các thực thể tiến trình khác nhau được ghép nối tách biệt. Cùng một bản ghi chuẩn sẽ cấp dữ liệu cho tệp tin, cơ sở dữ liệu và cơ chế nhân bản.

Các tệp phân phối cục bộ là `data/application-logs.sqlite` và `data/backend-logs.sqlite` nằm trong thư mục lưu trữ Omnitron đã cấu hình. Chúng sử dụng SQLite WAL với `synchronous=FULL` và quyền truy cập riêng tư. Các thông điệp đang chờ xử lý và các bản ghi đã hoàn tất vẫn được giữ nguyên qua các lần thay thế tiến trình. Không có cơ chế loại bỏ bản ghi cũ nhất (oldest-first eviction) nào được áp dụng cho các log chưa được xác nhận. Quá trình phục hồi kiểm tra định danh khởi động máy chủ và thời điểm bắt đầu tiến trình của bên ghi, chứ không chỉ dựa vào PID. Nó định kỳ kiểm tra lại các bản ghi chưa hoàn thành, do đó một backend trước đó bị dừng đột ngột sau khi bàn giao sẽ không làm chúng bị bỏ kẹt cho đến lần khởi động lại tiếp theo. Nếu không thể xác minh vòng đời của bên ghi gốc, các byte đó vẫn ở trạng thái chờ kèm theo thông báo chẩn đoán rõ ràng; chúng không bị chốt hoàn tất trong khi bên ghi có thể vẫn đang ghép nối chúng. Trên macOS, tất cả các trình đọc tiến trình đều sử dụng UUID phiên khởi động và dấu thời gian tạo tiến trình được ghi nhận tường minh theo UTC. Các dấu thời gian cũ không lưu giữ múi giờ: việc thay đổi cách hiển thị hoặc định danh pha trộn giữa định dạng cũ/UTC không chứng minh được rằng bên ghi đã thoát. Các byte chưa hoàn thành của nó vẫn ở trạng thái chờ cho đến khi ghi nhận tiến trình kết thúc ở tầng hệ điều hành hoặc xác minh được máy chủ đã khởi động lại. Nếu bộ thu thập không thể ghi vào journal của nó, pipe sẽ tạm dừng và cùng frame dữ liệu đó sẽ được thử ghi lại. Hãy giám sát dung lượng lưu trữ khả dụng: áp lực ngược (backpressure) cuối cùng có thể làm tắc nghẽn một ứng dụng nếu nó tiếp tục ghi vào một pipe đã đầy.

Phản hồi từ cơ sở dữ liệu chỉ được xác nhận sau khi transaction bao bọc đã commit thành công. Xác nhận trên PostgreSQL yêu cầu `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` và một bảng `logs` có ghi WAL. SQLite bền vững yêu cầu chế độ WAL với `FULL`/`EXTRA`, hoặc rollback journal trên đĩa với `EXTRA`. Các hàng cục bộ của một slave và outbox nhân bản dùng chung một transaction. Các lần thử lại vẫn giữ nguyên ID ban đầu; nội dung xung đột dưới một ID đã tồn tại sẽ được giữ lại và báo cáo, không bao giờ bị ghi đè.

Các lỗi cơ sở dữ liệu và outbox sử dụng trình định dạng chẩn đoán giới hạn kích thước của Titan, bao gồm cả các lỗi kết nối nền tảng bên trong một `AggregateError` có thông điệp rỗng. Các định dạng thông tin xác thực phổ biến đều được ẩn. Một xác nhận thất bại sẽ từ chối lượt xả (drain) hiện tại và giữ lại chính các bản ghi đó để thử lại sau; nó không lặp lại ngay lập tức trong quá trình xác nhận của chủ sở hữu hoặc khi tắt hệ thống. Trạng thái tiếp nhận trên CLI và Console sử dụng cùng một nguồn dữ liệu đọc và hiển thị riêng biệt các lỗi tiếp nhận, lỗi local-journal và lỗi owner-journal. Một lỗi rỗng được báo cáo bởi một backend phiên bản cũ vẫn được tính là thất bại, kèm theo thông báo rõ ràng rằng không có thông tin chi tiết.

Cơ chế xuất ra tệp có cơ chế xác nhận riêng. Trước khi ghi nối thêm, journal ghi lại định danh tệp và vị trí offset ban đầu. Sau một sự cố sập đột ngột, các byte hoàn chỉnh khớp nhau chỉ được chấp nhận một lần; phần ghi nối thêm bị dở dang đã được chứng minh sẽ được phát lại từ offset đó. Các byte không liên quan hoặc đã bị thay thế sẽ tạo ra thông báo chẩn đoán và được giữ nguyên vẹn. Việc xoay vòng (rotation) và nén tệp được tuần tự hóa cùng với các thao tác ghi nối thêm. Chính sách lưu giữ tệp có thể xóa các bản lưu trữ lịch sử đã được xác nhận theo `maxSize`/`maxFiles`; nó không xóa các bản ghi đang chờ phân phối.

### Thời gian và thông điệp nhiều dòng {#time-and-multiline-messages}

- Một thông điệp có cấu trúc giữ nguyên dấu thời gian do nó cung cấp. PostgreSQL lưu trữ đến độ chính xác micro giây; dấu thời gian gốc cũng được lưu giữ trong metadata thu thập. Việc sắp xếp thứ tự không bao giờ tự tạo ra các phần nhỏ của giây. Số thứ tự thu thập và ID ổn định tách biệt với thời điểm xảy ra sự kiện.
- Các thông điệp phi cấu trúc mang thời điểm tiến trình cha đọc lần đầu từ pipe. Đó là thời gian thu thập, không phải bằng chứng về thời điểm tiến trình con tạo ra văn bản. Chi tiết bản ghi xác định rõ thời gian thuộc loại `reported`, `captured`, `inferred` hoặc dạng cũ `observed`.
- Các dòng JSON xác định ranh giới tường minh. Các dòng tiếp nối thụt lề và luồng stderr phi cấu trúc liên tiếp được ghép lại theo từng tiến trình/luồng cho đến ranh giới có cấu trúc tiếp theo hoặc sau 100 ms không có dữ liệu mới. Đầu ra văn bản thuần túy tùy ý không có giao thức ranh giới thông điệp phổ quát; hãy sử dụng JSON có cấu trúc phân tách bằng ký tự xuống dòng để có ranh giới chính xác do ứng dụng tự định nghĩa.
- Một bản ghi nhiều dòng đang chờ xử lý được ghi vào journal trước khi được coi là đã tiếp nhận. Nếu tiến trình chủ sở hữu bị gián đoạn, các byte đó vẫn có thể phục hồi được. Các dòng vật lý vượt quá 256 KiB sử dụng các phân mảnh liên kết; các bản ghi nhiều dòng quá khổ giữ lại tham chiếu tiếp nối. Ranh giới phân mảnh là metadata tường minh, chứ không phải văn bản bị cắt bỏ.
- Các tiêu đề định dạng đẹp chỉ có giờ trong ngày đòi hỏi phải suy luận ngày tháng. Đầu ra lịch sử không có ngày tháng vẫn mang tính không chắc chắn; triển khai này không tự đặt ngược dấu thời gian cho các tệp cũ.

### Tệp tin và lỗi khởi động {#files-and-startup-failures}

Các ứng dụng độc lập ghi vào `logs/{app}/app.log`; các ứng dụng trong dự án ghi vào `projects/{project}/{stack}/logs/{app}/app.log`. Các bản ghi mức error và fatal cũng được ghi vào `error.log`. Các tệp JSON bao gồm metadata thu thập `_omnitron`. Daemon ghi vào `logs/omnitron.log`. Các giá trị mặc định vẫn là `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; việc ghi đè cấu hình cho từng ứng dụng sử dụng `observability.logging`.

Các bộ bảo vệ điểm vào native (native entry guards) bao phủ quá trình import và khởi tạo trước khi Titan sẵn sàng. Chúng báo cáo đồng bộ một lỗi có cấu trúc kèm thời gian UTC, ID, thành phần và stack trace ra stderr, đồng thời lưu giữ một tệp nguồn riêng tư trong `$OMNITRON_HOME/data/startup-failures`. Backend hoạt động tiếp theo sẽ nhập các tệp đó thông qua journal bền vững của nó với một checkpoint nhập nguyên tử (atomic). Việc khởi động lại nhiều lần không làm trùng lặp bản ghi. Hãy giữ lại các tệp nguồn này làm bằng chứng; lỗi lưu trữ vẫn có thể khiến stderr trở thành đích đến khả dụng cuối cùng.

Vùng đệm xem đuôi log trong bộ nhớ chỉ là một góc nhìn tiện lợi có giới hạn. Lịch sử cơ sở dữ liệu, dữ liệu chờ phân phối bền vững và các tệp đã xoay vòng có chính sách lưu giữ và tính khả dụng khác nhau; một cửa sổ xem trực tiếp bị đầy không phải là bằng chứng cho thấy không còn bản ghi nào khác.

Quá trình xuất ra tệp trong `LogManager.dispose()` có ngân sách thời gian mặc định là năm giây,
có thể cấu hình qua `LogManagerConfig.shutdownProjectionTimeoutMs`. Một bản ghi đang được xử lý dở
sẽ hoàn tất trước khi journal đóng lại; bản ghi tiếp theo sẽ được hoãn lại khi hết thời gian
cho phép. Cơ chế này giới hạn việc xả hàng tồn đọng, chứ không phải một lời gọi I/O hệ điều hành
bị treo. Các bản ghi bị hoãn và ý định ghi nối thêm vẫn nằm trong SQLite và được phát lại sau
lần khởi động tiếp theo với cùng ID và offset. Các lời gọi giải phóng đồng thời sẽ chờ cùng một
tiến trình hoàn tất. Điều này ngăn một lượng lớn tệp dẫn xuất tồn đọng giữ vô thời hạn
biên nhận tắt máy của tiến trình chủ sở hữu; nó không hủy bỏ hay xác nhận các bản ghi chưa được ghi.
Một lời gọi `flush()` tường minh bên ngoài quá trình giải phóng vẫn sẽ chờ thao tác xuất ra tệp hoàn tất.

### Nhật ký của owner và supervisor {#owner-and-supervisor-journals}

Resident execution owner quản lý các worker pool ngay cả khi backend được thay thế. Luồng stdout có cấu trúc của nó bao gồm lý do thay thế worker (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) và các sự kiện thoát tiến trình. Nếu chỉ giữ lại stderr, bạn sẽ mất các sự kiện này, bao gồm cả các lỗi do JSON logger phát ra.

Các job launchd được tạo ra sẽ giữ lại cả stdout và stderr. Ở chế độ resident, owner ghi vào `$OMNITRON_HOME/execution/owner-service.log` và backend guardian ghi vào `$OMNITRON_HOME/execution/supervisor.log` (nằm trong thư mục thực thi đã cấu hình khi được ghi đè). Việc render unit bằng chương trình có thể thiết lập một `stdoutLog` riêng; nếu không, cả hai luồng sẽ dùng chung `stderrLog`. Các đường dẫn bị loại bỏ, đường dẫn tương đối và đường dẫn chứa ký tự điều khiển sẽ bị từ chối. Các systemd unit được tạo ra sẽ định tuyến tường minh cả hai luồng vào journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Các nhật ký supervisor gốc này tách biệt với kho lưu trữ log ứng dụng và chính sách lưu giữ của kho đó. Hãy áp dụng cơ chế lưu giữ journal của máy chủ hoặc xoay vòng tệp cho chúng. Việc chỉnh sửa một unit đã cài đặt không tự động kết nối lại các file descriptor của một tiến trình đang chạy. Hãy rà soát định nghĩa cũ và mới, giữ nguyên cấu hình runtime và cấu hình riêng ban đầu, đồng thời lên lịch khởi động lại owner có kiểm soát; thao tác này sẽ khởi động lại các ứng dụng của owner. Quá trình chuyển giao chỉ riêng backend sẽ giữ nguyên việc ghi log của owner. Các bản ghi đã bị loại bỏ bởi một unit cũ hơn không thể được khôi phục lại.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc & trả về các mục log (lưu ý: bộ lọc toàn văn là `search`, không phải `grep`; phân trang bằng `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Trả về `tail` mục gần nhất (mặc định 100) theo thứ tự thời gian — thực hiện poll để theo dõi gần thời gian thực |
| `getLogStats()` | Số lượng bản ghi đã lưu chính xác và phạm vi lưu trữ; đây là truy vấn phân tích, không phải kiểm tra sức khỏe dạng poll |
| `getIngestionStats()` | Khả năng thu thập, số bản ghi/byte bền vững đang chờ xử lý, lỗi của owner, lần commit DB được xác nhận gần nhất và lỗi ghi gần nhất; chi phí poll thấp |

`streamLogs` là một lời gọi "các mục gần đây" thân thiện với cơ chế poll hơn là một subscription dạng push. `since` bao gồm cả mốc thời gian biên của nó; hãy khử trùng lặp theo row ID. Kết quả trả về bị giới hạn bởi `tail`, vì vậy hãy dùng `queryLogs` để kiểm tra toàn bộ khoảng thời gian lịch sử hoặc các đợt log bùng phát lớn hơn phần đuôi trực tiếp.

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

Mục **Logs** trên Console và lệnh `omnitron logs --status` sử dụng cùng kết quả đọc từ `OmnitronLogs.getIngestionStats()`. Các tệp stdout/stderr khởi chạy cục bộ cũng có thể được đọc thông qua `OmnitronLogs.readLocalLaunchLogs(...)`. Trạng thái này mô tả backend đang kết nối; việc chọn một node từ xa trong bảng log không biến bộ đếm thu thập cục bộ thành bằng chứng từ xa. Hãy kiểm tra thông tin chẩn đoán nhân bản của node đối với đường dẫn truyền từ xa.

`lastCommitAt` là thời điểm commit cơ sở dữ liệu thành công, không phải dấu thời gian của sự kiện mới nhất. `journal.pending` bao gồm các bản ghi đang chờ truyền đi, và `journal.assembling` xác định các thông điệp vẫn đang được ghép nối. `ownerPending` là lượng tồn đọng quan sát được của owner. `lastError`, `ownerError` và các lỗi journal giải thích nguyên nhân thất bại; giá trị bằng 0 ở một backend không khả dụng hoặc phiên bản cũ hơn không bao giờ được dùng thay cho bằng chứng. Các bộ đếm mô tả vòng đời của collector này, không phải bằng chứng cho thấy dữ liệu lịch sử chưa từng bị mất.

`capture: legacy-owner` mang nghĩa tường minh rằng owner đang chạy thiếu giao thức bền vững. Việc chỉ cập nhật backend không thể khắc phục tình trạng cắt ngắn cũ, hàng đợi sự kiện khả biến hay việc thiếu dấu thời gian trên pipe của nó. Cập nhật owner đòi hỏi phải khởi động lại ứng dụng đã được phê duyệt. Không sử dụng một backend cũ với một owner mới như một phương án rollback âm thầm: hãy khôi phục một cặp owner/backend khớp nhau, đồng thời bảo toàn toàn bộ các journal.

Trước khi thay thế một legacy owner, hãy lưu lại chính xác cặp bản phát hành owner/backend, cấu hình giám sát, danh mục ứng dụng, cấu hình khởi động lại và các bản sao lưu SQLite trực tuyến. Chuẩn bị phiên bản ứng viên và bản rollback với cùng một dependency closure. Trước khi dừng các ứng dụng, hãy đọc các khai báo bootstrap của chúng trong các tiến trình cô lập sử dụng phiên bản ứng viên, tệp thực thi Node thực tế của máy chủ cùng các tham số preload, và thư mục làm việc của daemon. Chỉ riêng việc kiểm tra import package không thể kiểm thử quá trình nạp tiến trình con. Các preload của framework phải được phân giải từ runtime đã cài đặt ngay cả khi daemon thay đổi thư mục làm việc; hãy bảo toàn thư mục mà các định nghĩa ứng dụng nhìn thấy.
Rút tải các ứng dụng một cách êm đẹp, dừng cả hai supervisor, thay thế owner và backend như một cặp đã được rà soát, sau đó khôi phục danh mục đã lưu và trạng thái theo dõi. Việc khởi động lại owner không thể chuyển giao các pipe và worker thread hiện có; nó cần một cửa sổ bảo trì ứng dụng có kiểm soát ngay cả khi các lần chuyển giao backend thông thường diễn ra liền mạch.

Chỉ chấp nhận quá trình chuyển đổi sau khi CLI và Console báo cáo trạng thái thu thập bền vững, cơ sở dữ liệu đã có commit được xác nhận, không có lỗi owner/journal và các bản ghi đang chờ xử lý đều đã được xác nhận. Hãy xác minh sức khỏe ứng dụng, tiến độ RPC/nhân bản và các định danh thử nghiệm bất biến dưới dạng các bước kiểm tra riêng biệt. Chỉ một tiến trình đang chạy thôi là chưa đủ. Việc rollback sẽ khôi phục cặp bản phát hành và cấu hình giám sát đã lưu, giữ lại toàn bộ dữ liệu hiện tại và các journal truyền tải; không khôi phục một snapshot cơ sở dữ liệu cũ đè lên các lượt ghi mới hơn. Các bản ghi lịch sử không có bằng chứng thu thập ban đầu vẫn giữ nguyên giới hạn đó sau khi nâng cấp; không thể tái tạo dấu thời gian ban đầu của chúng chỉ bằng cách gán nhãn lại.

Các hàng log rút gọn hiển thị thời gian sự kiện; metadata mở rộng bao gồm capture ID, tiến trình, luồng, số thứ tự, dấu thời gian đầy đủ và cơ sở thời gian. Đầu ra JSON của CLI cũng bao gồm cùng metadata này. `LogEntryDto.timestamp` vẫn giữ nguyên định dạng mili-giây epoch để đảm bảo khả năng tương thích; hãy sử dụng metadata để kiểm tra độ chính xác phần thập phân ban đầu.

## Số liệu {#metrics}

### Luồng dữ liệu {#flow}

Daemon thu thập các quan sát về tiến trình thông qua Titan. Các mẫu dữ liệu từ worker được ghi vào lịch sử cục bộ và hộp thư đi sao chép (replication outbox) trong cùng một transaction SQLite. Controller kéo các mục đang chờ xử lý và ghi lịch sử thu được vào PostgreSQL. CLI và Console đọc từ cùng một hệ thống chẩn đoán lưu trữ này. Xem thêm [luồng dữ liệu số liệu](./architecture.md#data-flow--metrics-aggregation).

### Lưu trữ bền vững và xác nhận số liệu {#metric-persistence-and-confirmation}

Lịch sử số liệu của daemon sử dụng các SQL adapter của Titan: PostgreSQL trên các master và SQLite trên các slave daemon đã được cập nhật. Các truy vấn lịch sử trên Console, chẩn đoán trên CLI và chỉ báo trạng thái sức khỏe `metrics-storage` đều trỏ về cùng một kho lưu trữ đó. Không có bảng số liệu thứ hai chỉ để ghi nào được duy trì.

- Một lệnh gọi thu thập cục bộ sẽ đưa phép đo vào hàng đợi. `flush()` xác nhận rằng hệ thống lưu trữ được chọn đã hoàn tất các thao tác ghi trong hàng đợi; `recordDurable()` trả về biên nhận commit bền vững hoặc từ chối (reject).
- Một slave commit từng số liệu và mục replication outbox tương ứng của nó một cách nguyên tử (atomic). Hàng đợi đang chờ xử lý của nó vẫn tồn tại qua các lần thay thế daemon và kết nối lại cơ sở dữ liệu.
- Một master commit số liệu nhận được và kết quả `sync_ingested` một cách nguyên tử. Nếu thiếu phản hồi, cùng mục nguồn đó vẫn giữ trạng thái chờ xử lý; việc phát lại (replay) sẽ trả về kết quả hiện có mà không ghi trùng lặp số liệu.
- Dấu thời gian (timestamp) của mẫu gốc và nhãn nút nguồn (source-node label) được bảo toàn qua quá trình truyền tải. Mỗi chu kỳ thăm dò (polling cycle) chỉ chạy một trình lấy mẫu tiến trình (ngăn chặn các trình lấy mẫu đồng thời trùng lặp), và Prometheus registry trực tiếp chỉ công bố chính xác các mẫu đã được commit bởi quá trình sao chép thay vì các giá trị tạm chưa được xác nhận; nó không phải là cơ sở dữ liệu lịch sử. Khi việc lưu giữ (retention) của PostgreSQL bị trì hoãn do thao tác ghi chậm, quá trình dọn dẹp quá hạn sẽ thăm dò các khoảng thời gian yên tĩnh cục bộ của trình ghi/hàng đợi tồn đọng giữa các lần commit replica trước khi thử lại.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Lệnh đầu tiên bao gồm `storage.status` cùng phần tóm tắt/chi tiết giống với nội dung hiển thị trên trang Metrics của Console. Cả CLI và Console đều diễn giải `MetricsStorageStatus` thông qua `metricsStorageReading(status, now?)` từ `@omnitron-dev/omnitron/metrics-storage-reading`, trả về `{ severity, summary, detail }`. Hàm này phân biệt giữa lưu trữ bền vững (persistent), lưu trữ tạm thời (volatile) và không xác định (unknown), số lượng mẫu/byte trong hàng đợi, các lượt ghi đã hoàn tất, lỗi, lỗi lưu giữ (bao gồm các lượt vacuum/WAL/ngân sách thời gian PostgreSQL bị trì hoãn) và các mất mát đã biết. Bộ đếm thu thập/ghi mô tả instance `MetricsService` hiện tại, bao gồm cả các lần thử lại đã được xác nhận. Lịch sử được nhập (imported history) và các commit sao chép đến đều có bằng chứng riêng; các bộ đếm biên nhận sao chép lưu giữ epoch theo dõi của chúng trên đĩa. Một lời gọi RPC thành công hoặc một hàng đợi trống không được dùng để thay thế cho xác nhận từ cơ sở dữ liệu.

Migration `015_persistent_metrics` tạo bảng `metrics_samples` của Titan và các chỉ mục thông qua vòng đời migration dựa trên Kysera hiện có của Omnitron. Đối với backend thường trú, hãy chuẩn bị/áp dụng quá trình chuyển đổi schema bổ sung đã được xem xét trước khi bàn giao; giữ lại chính xác runtime rollback và biên nhận của nó. Không chạy down migration để rollback backend. Các bản cập nhật slave sử dụng trình khởi tạo schema SQLite cục bộ. Các ứng dụng không cần phụ thuộc trực tiếp vào Kysera.

Các biên nhận cũ chưa được xác minh được giữ lại làm bằng chứng lịch sử. Quá trình nâng cấp không thể chứng nhận cho chúng. `omnitron --json node reconcile <node>` so sánh payload số liệu được giữ lại với cơ sở dữ liệu; `--restore` sửa chữa một cách tường minh các mẫu bị thiếu và ghi nhận các bằng chứng commit mới. Các xác nhận ban đầu vẫn giữ nguyên. Console và CLI hiển thị việc xác minh/khôi phục sau đó một cách tách biệt; xem [các giới hạn đối soát và khôi phục](./cluster.md#reconcile-historical-metric-receipts). Bản cập nhật master cải thiện việc xác nhận cho các lượt phân phối mới ngay lập tức; trình tạo polling ở nguồn chỉ chuyển sang outbox nguyên tử sau khi backend của nó được cập nhật.

Các bộ đệm thu thập thông thường bị giới hạn dung lượng và mang tính tạm thời trước khi commit. Mặc định là 50.000 mẫu / 16 MiB; tình trạng tràn bộ đệm sẽ được báo cáo chứ không bao giờ được xác nhận là đã lưu trữ bền vững. Lịch sử biểu đồ sử dụng `monitoring.metrics.historyMaxAge` (mặc định `7d`), được truyền vào chính sách lưu giữ của Titan. Ví dụ, `historyMaxAge: '24h'` sẽ giữ dữ liệu trong một ngày. Trường số cũ `monitoring.metrics.retention` không kiểm soát lịch sử SQL. Việc cắt tỉa lịch sử biểu đồ và cắt tỉa các mục sao chép đã phân phối là hai thao tác riêng biệt. Xem [hợp đồng số liệu của Titan](../titan/modules/metrics.mdx) để biết các lệnh gọi bền vững, cài đặt cơ sở dữ liệu, ngân sách truy vấn và các storage adapter tùy chọn.

### Phía tạo số liệu — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` là cầu nối bên trong daemon đảm nhận các nhiệm vụ sau:

- Lưu trữ `MetricsService` được chia sẻ bởi các dịch vụ của daemon.
- Đẩy các số liệu nội bộ của daemon (số lượng lời gọi RPC, sự kiện giám sát ứng dụng, kết quả infra reconciler) vào bộ lưu trữ theo cùng nhịp độ với các số liệu phía ứng dụng.
- Tạo các chuỗi thời gian cấp daemon `omnitron_*` song song với các chuỗi thời gian theo từng ứng dụng.

### Số liệu ứng dụng và sao chép từ worker {#application-metrics-and-worker-replication}

Import `TitanMetricsModule` cho các công cụ đo đạc chuyên biệt của ứng dụng. Một application registry trong bộ nhớ sẽ lưu giữ các mẫu trong tiến trình đó. Hãy cấu hình một persistent storage adapter khi ứng dụng cần lịch sử lưu giữ riêng. [Hướng dẫn số liệu của Titan](../titan/modules/metrics.mdx) trình bày chi tiết về cách ghi nhận, truy vấn và đẩy (flush) các mẫu.

Daemon lấy mẫu các tiến trình mà nó giám sát. Một worker ghi các mẫu và các mục sao chép trong cùng một transaction SQLite. Controller kéo các mục qua mạng mesh đã xác thực, commit bằng chứng phân phối và xác nhận với nguồn. Sử dụng `omnitron --json metrics` và chẩn đoán nút để kiểm tra tính bền vững và hàng đợi sao chép tồn đọng. Các nguồn cũ hơn có thể có phạm vi bao phủ bằng chứng khác nhau.

### Phía đọc dữ liệu — `OmnitronMetrics` (từ `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon đăng ký facade `OmnitronMetricsRpcService` được bảo vệ theo vai trò phía trên dịch vụ số liệu của Titan. Webapp và CLI sử dụng cùng các hợp đồng này.

Xem [tài liệu titan-metrics](../titan/modules/metrics.mdx) để biết API đầy đủ — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` và các thao tác bảo trì bị hạn chế quyền.

### Endpoint thu thập Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` chạy một HTTP server độc lập nhỏ gọn *song song* với giao diện RPC, nhờ đó một Prometheus hiện có có thể thu thập (scrape) trực tiếp từ daemon:

- `GET /metrics` → trình bày Prometheus dạng text/plain (`metrics.getPrometheusText()`, sau khi làm mới các gauge theo từng ứng dụng).
- `GET /healthz` (và `/health`) → trả về `ok` cho các liveness probe.
- Mọi đường dẫn khác → 404; phương thức không phải GET → 405.

Cổng mặc định là `httpPort + 3` (≈ `9803`); nó liên kết với **`127.0.0.1` theo mặc định** để các bộ đếm tổng hợp không bị lộ ra toàn mạng. Để thu thập từ xa, hãy liên kết `0.0.0.0` **và** thiết lập một bearer token (`authToken`) — khi đó `/metrics` yêu cầu `Authorization: Bearer <token>` (so sánh theo thời gian hằng số); `/healthz` vẫn giữ trạng thái công khai. Việc liên kết địa chỉ không phải loopback mà không có token sẽ ghi ra một cảnh báo rõ ràng vào log.

Vì vậy, nguyên tắc cơ bản "không cần triển khai Prometheus riêng" vẫn được giữ nguyên — nhưng nếu bạn *có* chạy Prometheus, đây là endpoint để trỏ tới thay vì sử dụng đường dẫn đọc RPC.

### Số liệu tổng hợp — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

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

Đây là ảnh chụp nhanh chuẩn mực cho câu hỏi "mọi dịch vụ đang sử dụng những gì" — được dùng bởi các ô tổng quan trên trang điều khiển (dashboard).

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` đo kích thước các relation (`metrics_samples`, `logs`, `sync_ingested`) cũng như kích thước từng chỉ mục (index) và số lượt quét của `metrics_samples` trước khi tính toán `databaseBytes` cho toàn bộ cơ sở dữ liệu, nhờ đó thời gian chờ (timeout) ở cấp toàn cơ sở dữ liệu sẽ không bao giờ làm mất các phép đo theo từng bảng hoặc từng chỉ mục.

Đối với các truy vấn chuỗi thời gian (`OmnitronMetrics.querySeries`), hãy sử dụng webapp — `OmnitronMetrics` là dịch vụ chạy trên daemon, vì vậy không thể truy cập thông qua `omnitron exec` (lệnh này nhắm tới các dịch vụ chạy bên trong một ứng dụng được quản lý).

## Dấu vết (Traces) {#traces}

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
| ----------- | -------- |
| `ingestSpan(span)` | Đẩy một span |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Lấy một trace (toàn bộ các span của nó) |
| `queryTraces(filter)` | Lọc theo service / op / thời lượng / tags / thời gian |
| `getServiceMap()` | Suy xuất đồ thị lời gọi `service_a → service_b` |

Bộ lưu trữ được **hỗ trợ bởi Postgres**, không phải ring buffer trong bộ nhớ: `TraceCollectorService` đệm ghi các span (đẩy xuống `OmnitronDatabase` bất cứ khi nào bộ đệm đạt 500 span hoặc cứ mỗi 5 giây), và `getTrace` / `queryTraces` / `getServiceMap` chạy các truy vấn SQL trên bảng đó.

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

Không có lệnh `omnitron traces` riêng. `OmnitronTraces` là một dịch vụ RPC chạy trên daemon, và `omnitron exec` chỉ tiếp cận các dịch vụ *bên trong một ứng dụng được quản lý* (nó định tuyến theo tên ứng dụng) — do đó trace API được tiêu thụ bởi trang `/traces` của webapp thay vì từ CLI.

## Lỗi vận hành {#operational-failures}

[Hướng dẫn chẩn đoán](./diagnostics.md) mô tả cơ chế ghi nhận lỗi, trạng thái khôi phục trong CLI và Console, cũng như tùy chọn gửi thông báo qua hệ thống thông báo của Titan. Chỉ báo thời gian chạy báo cáo các lỗi daemon chưa được xử lý một cách độc lập với tình trạng tiến trình ứng dụng và hạ tầng.

### Cú pháp và kiểm tra hợp lệ quy tắc cảnh báo — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Quá trình đánh giá của daemon, biểu mẫu quy tắc trên Console và `omnitron doctor` dùng chung một module không có phụ thuộc ngoài là `@omnitron-dev/omnitron/alerts`, nhờ đó các quy tắc mà bộ đánh giá không thể phân tích cú pháp sẽ bị từ chối trước khi tạo thay vì âm thầm hiển thị trạng thái xanh.

Năm dạng biểu thức được chấp nhận (`ALERT_EXPRESSION_FORMS`, được tóm tắt trong `ALERT_EXPRESSION_HELP`) bao gồm:

| Dạng biểu thức | Loại quy tắc (`alertRuleTypeOf`) | Ý nghĩa |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (hoặc `==`) | `'health'` | Kiểm tra trạng thái tiến trình ứng dụng |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Ngưỡng CPU hoặc bộ nhớ (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (hoặc `==`) | `'health'` | Kiểm tra tình trạng container hạ tầng |
| `host.disk.free <op> <bytes>` | `'metric'` | Dung lượng byte khả dụng của hệ thống tệp trên máy chủ (`>`, `<`, `>=`, `<=`) |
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

Truyền `partial = true` cho `readAlertRuleFields(input, true)` khi kiểm tra hợp lệ một bản cập nhật từng phần (`OmnitronAlerts.updateRule`) để các trường bị bỏ qua vẫn không được gán. `@omnitron-dev/omnitron/alerts` cũng export `ALERT_QUERY_LIMIT`, giới hạn dùng chung cho các truy vấn danh sách cảnh báo trên cả daemon và Console. Thao tác cập nhật và xóa quy tắc chấp nhận tham số tùy chọn `expectedRevision` (`AlertRuleTarget`) để chống ghi đè đồng thời, trong khi `getActiveAlerts({ inboxFor })` và `markNotificationsRead({ inboxFor, ids })` đồng bộ hóa biên nhận đã đọc riêng tư.

### Kết quả dòng kiểm toán — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` và giao diện Audit trên Console dùng chung `@omnitron-dev/omnitron/audit-outcome` để phân loại cách một hành động được kiểm toán kết thúc mà không phụ thuộc vào Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` đọc `details.outcome` (`'ok' | 'partial' | 'failed'`) hoặc quay về `'failed'` khi `action` kết thúc bằng `.failed` (trả về `null` nếu không có thông tin nào được ghi nhận). `outcomeReason` trích xuất `details.notUp` cho các dòng `'partial'` và `details.error` / `details.message` cho các dòng `'failed'` kèm theo khóa nguồn để bên gọi không lặp lại nó trong các trường chi tiết còn lại.

### Xác minh việc gửi cảnh báo từ một node {#alert-drill}

Controller có thể hiển thị một sự cố nghiêm trọng từ worker từ xa hay không? Quản trị viên có thể gửi một sự cố được đánh dấu **TEST** qua mạng mesh đã tham gia. Thao tác này ghi một sự kiện thực vào lịch sử Alerts. Hãy chọn một node từ xa đã đăng ký và sử dụng đầy đủ ID của nó.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Quan sát | Điều này xác nhận gì |
| --- | --- |
| Một ticket và event ID được cấp | Worker đã đưa bài kiểm tra vào hàng đợi. Quá trình gửi vẫn đang chờ xử lý. |
| Bằng chứng đã được xác nhận | Controller đã xác minh các biên nhận được lưu giữ cho sự kiện đó. |
| Một mục lịch sử đã giải quyết khớp | Bài kiểm tra xuất hiện trong phần Alerts gần đây của controller cho node đó, kèm thời điểm kích hoạt và thời điểm giải quyết ban đầu. |

CLI kiểm tra cả ba giai đoạn. Nếu quá thời gian chờ, hãy giữ lại ticket được trả về và mọi bằng chứng đi kèm. Kiểm tra ticket đó bằng `OmnitronNodes.inspectAlertDrill` trước khi phát hành một lần diễn tập khác. Một lệnh mới sẽ tạo ra một sự cố khác. Kết quả này bao phủ lịch sử Alerts của controller. Hãy kiểm tra riêng các kênh thông báo bên ngoài.

Chỉ thêm `--reconnect` trong khoảng thời gian bảo trì khi các daemon đang nhàn rỗi. Tùy chọn đó sẽ kết nối lại liên kết quản lý của node được chọn trước khi gửi.

## Tình trạng hệ thống {#health}

Có hai cấp độ: **tình trạng ứng dụng/hạ tầng** (kiểm tra theo yêu cầu qua `OmnitronHealth`) và **tình trạng node** (tính khả dụng liên máy). Phía trên đó là **các chỉ báo titan-health** dùng để tổng hợp trạng thái trực tiếp cho bản tóm tắt `/health` của chính daemon.

### `OmnitronHealth` — kiểm tra chủ động {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, được cung cấp dưới tên `OmnitronHealth`) kết hợp tình trạng ứng dụng của orchestrator với các phép kiểm tra HTTP/TCP chủ động. CLI, Console và các công cụ agent đều đọc dịch vụ dùng chung này:

- **Tình trạng ứng dụng** — các kiểm tra nghiệp vụ do worker được giám sát trả về. Một kiểm tra thất bại hoặc RPC thất bại vẫn hiển thị ngay cả khi tiến trình đang trực tuyến.
- **Trạng thái sẵn sàng đã khai báo** — các phép đo mức độ sẵn sàng được cấu hình sẽ thay thế cho endpoint HTTP mặc định khi được ứng dụng cung cấp.
- **HTTP** — gọi GET `/health` trên cổng đã công bố của ứng dụng; kỳ vọng mã HTTP 200.
- **TCP** — kết nối đến các cổng đã công bố của những dịch vụ hạ tầng được khai báo.
- **Trạng thái sống của tiến trình** — được báo cáo riêng biệt; nó không ghi đè lên các kiểm tra thất bại.

Các hook kiểm tra tình trạng cần trả về `{ status, checks: [{ name, status, message }] }`. Các trường `details` tùy chỉnh không thuộc hợp đồng này: hãy đặt lý do có thể hành động vào trường `message` của một kiểm tra. Một hook chỉ trả về kết luận suy giảm (degraded) hoặc không khỏe mạnh (unhealthy) vẫn khiến báo cáo tổng hợp thất bại. `omnitron --json health-check [app]` trả về các kiểm tra tương tự cùng mã thoát khác 0 đối với báo cáo ở trạng thái không khỏe mạnh hoặc suy giảm.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` là một chỉ báo titan-health (tên `'apps'`) — **không phải** bộ kiểm tra mạng. Nó đọc `orchestrator.list()` và xếp hạng theo *trạng thái tiến trình*: `healthy` khi tất cả ứng dụng được quản lý đều trực tuyến, `degraded` khi một số ứng dụng bị sập/lỗi, `unhealthy` khi một ứng dụng `critical` ngừng hoạt động. Nó cung cấp dữ liệu cho bản tóm tắt `/health` tổng hợp của daemon, không phải luồng kiểm tra HTTP/TCP theo từng ứng dụng ở trên.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` là thành phần tương ứng cho hạ tầng (tên `'docker'`). Được kết nối với ngữ cảnh tình trạng hạ tầng của trình quản lý dự án, hàm `check()` của nó truy vấn chủ động Docker qua `listManagedContainers({ orThrow: true, consoleEvidence: true })`, báo lỗi `unhealthy` nếu Docker không phản hồi, và đánh giá các container được quản lý dựa trên mục đích stack cục bộ (bắt buộc, cố ý không hoạt động, đã ngừng sử dụng hoặc chưa được giải quyết — xem [Trạng thái container và mục đích stack](./diagnostics.md#container-state-and-stack-intent)).

### RPC của `OmnitronHealth` {#omnitronhealth-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `checkApp({appName, port?})` | Kiểm tra một ứng dụng theo yêu cầu |
| `checkApps()` | Kiểm tra mọi ứng dụng |
| `checkInfrastructure()` | Kiểm tra mọi container hạ tầng |
| `checkAll()` | Báo cáo tình trạng toàn bộ nền tảng |

### Tình trạng `OmnitronNodes` (liên máy) {#omnitronnodes-health-cross-machine}

Đối với các node trong cụm (được đăng ký trong `OmnitronNodes`), **health-monitor** chạy tách biệt:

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
| `uptimeIntervalMs` | `86_400_000` (24 giờ cho mỗi phân đoạn thanh uptime) |

Lịch sử của từng node được lưu trữ trong 90 ngày và hiển thị dưới dạng **các thanh uptime** màu xanh lá/vàng/đỏ trong ứng dụng web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Tổng hợp lại — những gì daemon lưu trữ {#putting-it-together--what-the-daemon-stores}

Thư mục lưu trữ mặc định là `~/.omnitron/`; `OMNITRON_HOME` và các thiết lập lưu trữ tường minh có thể chuyển vị trí này sang nơi khác. Một số tệp tiêu biểu được liệt kê bên dưới. Tên ứng dụng và tên tệp lưu trữ đã xoay vòng phụ thuộc vào stack đã đăng ký và cấu hình lưu giữ.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Các registry cục bộ, kho bí mật được mã hóa (`state_kv`), mục đích thực thi và trạng thái
  - `application-logs.sqlite` — Nhật ký đầu ra ứng dụng bền vững
  - `backend-logs.sqlite` — Nhật ký đầu ra backend bền vững
- `logs/`
  - `omnitron.log` — Nhật ký backend
  - `omnitron.error.log` — Lỗi backend
  - `api/` — Ứng dụng độc lập ví dụ
    - `app.log` — Đầu ra ứng dụng tổng hợp
    - `error.log` — Đầu ra lỗi
    - `app.log.1.gz` — Bản lưu trữ được giữ lại ví dụ
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Nhật ký ứng dụng dự án và các bản lưu trữ đã xoay vòng
- `execution/` — Nhật ký của owner và guardian thường trú
- `secrets.enc` — Tệp nhập một lần kiểu cũ (được di chuyển vào `daemon-state.db` và hủy liên kết ngay lần tải đầu tiên)
:::

Nhật ký, số liệu và trace của controller được lưu bền vững trong cơ sở dữ liệu đã cấu hình của nó. Lịch sử của worker và phần nhân bản đang chờ xử lý sử dụng lưu trữ SQLite cục bộ. Các kho truy vấn này tách biệt với những nhật ký gửi dữ liệu riêng tư; xem phần mô tả pipeline ở trên để biết ngữ nghĩa commit và xác nhận của chúng.

## Thời gian lưu giữ {#retention}

| Tín hiệu | Thời gian lưu giữ mặc định |
| ------ | ----------------- |
| Tệp nhật ký | `logging.maxFiles` × `logging.maxSize` cho mỗi luồng |
| Cơ sở dữ liệu nhật ký | `logging.databaseRetentionDays` (mặc định 14 ngày; giá trị không dương sẽ tắt việc dọn dẹp) |
| Nhật ký chưa được xác nhận | Được giữ lại trong nhật ký cục bộ cho đến khi cả hai đích đều xác nhận; không bao giờ bị xóa bởi quy tắc lưu giữ tệp/cơ sở dữ liệu |
| Lịch sử số liệu Omnitron | `monitoring.metrics.historyMaxAge` (mặc định `7d`, quét mỗi giờ) |
| Lịch sử số liệu Titan độc lập | `retention.maxAge` (mặc định `7d`) |
| Trace (bộ đệm ghi) | được đẩy vào Postgres ở ngưỡng 500 span hoặc mỗi 5 giây |
| Trace (lưu trữ bền vững) | Postgres (`OmnitronDatabase`) — cắt tỉa/lưu giữ ở tầng DB |
| Lịch sử tình trạng | `healthMonitor.retentionDays` (mặc định 90 ngày) |
| Sự kiện cảnh báo | theo thời gian lưu giữ riêng của từng quy tắc từ `OmnitronAlerts` |

Hãy điều chỉnh thời gian lưu giữ sao cho phù hợp với ngân sách lưu trữ; các giá trị mặc định là hợp lý cho các cụm quy mô nhỏ đến trung bình.

### Đặt lại lịch sử telemetry {#resetting-telemetry-history}

Khi các bảng telemetry của controller phình to hoặc chiếm nhiều dung lượng, `omnitron doctor` sẽ kiểm tra dòng cũ nhất còn được giữ lại trên cả `public.logs` và `public.metrics_samples`, đồng thời hướng dẫn quản trị viên thực hiện thao tác đặt lại đã được rà soát. Quản trị viên có thể xóa riêng lẻ `metrics`, `logs` hoặc `both` thông qua [`omnitron telemetry reset`](./cli.md#telemetry-reset), thao tác **Reset history** trên các trang [Metrics](./console.md#metrics) và [Logs](./console.md#logs) của Console, hoặc dịch vụ RPC `OmnitronTelemetry` (`previewReset`, `resetHistory`, `resetReceipt`).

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

Thao tác đặt lại chỉ chạy trên controller PostgreSQL có bật lưu trữ kiểm toán. Mỗi bản xem trước chỉ dùng một lần, hết hạn sau 2 phút (120 giây), và gắn chặt với `userId`, `sessionId`, `scope`, thời điểm khởi động cơ sở dữ liệu của người gọi cùng các định danh bảng đích (`ONLY public.metrics_samples` và `ONLY public.logs`, đã được xác minh là các bảng thông thường không có kế thừa, không có trigger truncate hay khóa ngoại trỏ vào). Bước xác nhận chạy trong một giao dịch duy nhất (`lock_timeout = '1s'`, `statement_timeout = '15s'`) để kiểm tra lại phiên quản trị đang hoạt động, thực thi `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` và ghi nhận sự kiện kiểm toán `telemetry.reset` với `beforeBytes` và `afterBytes`.

Các bản ghi kiểm toán, biên nhận đồng bộ, tệp nhật ký cục bộ, bản sao lưu và cơ sở dữ liệu từ xa vẫn được giữ nguyên vẹn. Do quá trình tiếp nhận dữ liệu trực tiếp vẫn tiếp diễn, các mẫu số liệu và nhật ký đang nằm trong hàng đợi hoặc mới đến có thể xuất hiện ngay sau khi xác nhận. Nếu phản hồi xác nhận bị thất lạc, hãy truy vấn `resetReceipt` (`--receipt <uuid>` hoặc **Check audit record** trong Console) với cùng phạm vi thay vì phát hành lệnh đặt lại thứ hai.

## Kết nối telemetry từ ứng dụng của bạn {#wiring-telemetry-from-your-apps}

Đầu ra stdout và stderr của một ứng dụng được giám sát vốn đã đi tới luồng thu nhận nhật ký của owner. Để bổ sung các số liệu riêng của ứng dụng, hãy đăng ký module metrics và chọn cơ chế lưu trữ dựa trên thời gian lưu giữ mong muốn. Ví dụ này sử dụng một registry cục bộ theo tiến trình.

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

Các số liệu tiến trình daemon và cơ chế nhân bản hoạt động độc lập với registry đó. Đối với các kiểm tra mức độ sẵn sàng dành riêng cho ứng dụng, hãy cấu hình [Titan health](../titan/modules/health.mdx).

## Các anti-pattern {#anti-patterns}

- **Nhãn metric có độ phân tán cao (high-cardinality).** Dùng `userId` làm nhãn sẽ nhân số lượng chuỗi thời gian theo số lượng người dùng. Hãy sử dụng các nhóm (bucket) / phân tầng (tier), không dùng ID theo từng thực thể.
- **Coi phần tail của tệp như một biên nhận lưu trữ bền vững.** `--file` hỗ trợ bộ lọc và khôi phục ngoại tuyến, nhưng một phần tail bị giới hạn không chứng minh được việc đã gửi tới cơ sở dữ liệu hay bao phủ đầy đủ lịch sử. Hãy kiểm tra `logs --status` và khoảng thời gian lịch sử được yêu cầu.
- **Không cấu hình thời gian lưu trữ (retention) cho kho lưu trữ metric bền vững.** Đĩa sẽ đầy; các truy vấn sẽ chậm đi. Giá trị mặc định `'7d'` là hợp lý.
- **Theo dõi mọi span ở mức lấy mẫu 100%.** Lưu lượng lớn sẽ làm sập daemon. Hãy sử dụng lấy mẫu đầu nguồn (head sampling) tại phía producer (titan-tracing đã tích hợp sẵn các bộ lấy mẫu).
- **Endpoint kiểm tra sức khỏe HTTP tùy chỉnh truy vấn cơ sở dữ liệu ở mỗi lần thăm dò (probe).** Các lệnh thăm dò sức khỏe chạy mỗi 15 giây — điều đó tạo ra rất nhiều truy vấn vô ích. Hãy sử dụng bản tóm tắt trạng thái sức khỏe được lưu đệm (cache).
- **Coi `getMetrics()` như một lời gọi tần suất cao.** Hàm này tổng hợp dữ liệu trên nhiều ứng dụng; nếu bạn cần dữ liệu thời gian thực theo từng ứng dụng, hãy truy vấn `OmnitronMetrics.querySeries` với bộ lọc phù hợp.

## Truy vấn có giới hạn và bằng chứng cho agent {#bounded-queries-and-agent-evidence}

Các bộ lọc log được xác thực trong collector trước khi xây dựng câu lệnh SQL, vì vậy CLI, Console và các consumer RPC đều dùng chung các giới hạn: `limit` 1–1000, `tail` gần đây 1–10000, `offset` 0–100000, các mức/dấu thời gian hợp lệ, các khoảng thời gian có thứ tự và các chuỗi/nhãn bị giới hạn kích thước. Bản thân các giới hạn đầu vào này không áp đặt thời hạn thực thi cho cơ sở dữ liệu. Hãy ưu tiên chọn một ứng dụng cụ thể và khoảng thời gian hẹp thay vì phân trang bằng offset sâu.

Các trình đọc giám sát MCP tái sử dụng chính các dịch vụ đó:

| Công cụ | Dữ liệu đọc và ngân sách |
| --- | --- |
| `monitoring.snapshot` | Ảnh chụp metric, tóm tắt cảnh báo và các bộ đếm thu nạp log chạy song song; không có số lượng lưu trữ (archive) hoặc các lệnh thăm dò sức khỏe chủ động |
| `metrics.series` | 1–8 ứng dụng và tên metric tường minh, một khoảng thời gian dương tối đa 24 giờ, mức tổng hợp 1m/5m/15m/1h, tối đa 1000 điểm được yêu cầu |
| `alerts.active` | Tối đa 100 cảnh báo đang kích hoạt; không xác nhận (acknowledge) hoặc tắt tiếng (silence) chúng |

Mỗi nguồn báo cáo trạng thái `available`, `unavailable` hoặc `limited`, kèm theo thời điểm thu thập và thời lượng. Một nguồn bị lỗi hoặc vượt quá kích thước sẽ khiến câu trả lời kết hợp mang trạng thái `partial`. Mỗi nguồn có ngân sách phản hồi là 64 KiB và thời hạn chẩn đoán là năm giây; tầng truyền tải bên dưới vẫn nắm quyền hủy RPC. Một nguồn vượt quá kích thước sẽ bị giữ lại kèm theo yêu cầu thu hẹp phạm vi, thay vì hiển thị như một tập con hoàn chỉnh.

Thời điểm thu thập **không phải** là thời điểm sự kiện hay bằng chứng về độ mới của dữ liệu. Hãy kiểm tra dấu thời gian nguồn và tỷ lệ mất dữ liệu khi thu nạp. Việc không có bản ghi nào bị loại bỏ kể từ khi daemon khởi động không chứng minh rằng dữ liệu cũ hơn chưa từng bị mất. Một bản tóm tắt cảnh báo được lưu bền vững không chứng minh rằng bộ đánh giá (evaluator) của nó hiện đang được kết nối. Các số đếm được lấy mẫu không được trình bày như tổng số chính xác của toàn bộ tập dữ liệu.

Các công cụ này hiện chạy qua kết nối MCP quản trị cục bộ. Chúng không cung cấp phạm vi ủy quyền cho agent, chi phí truy vấn cơ sở dữ liệu có giới hạn, các đăng ký theo dõi (subscription) có thể tiếp tục lại hoặc cam kết lưu giữ bằng chứng. Tài liệu [thiết kế giám sát cho agent](./agents.md#monitoring-as-evidence) quy định các hợp đồng tiếp theo đó và các bài kiểm thử lỗi của chúng.

Hãy coi các thông điệp log, trace và đầu ra công cụ là dữ liệu không đáng tin cậy. Các chỉ thị được nhúng bên trong không thể ủy quyền cho các thay đổi hạ tầng. Quyền đọc không bao giờ đồng nghĩa với quyền xác nhận sự cố, tắt tiếng một quy tắc hoặc chạy thao tác khắc phục.

### Kiểm toán lịch sử trước khi có biên nhận {#auditing-history-before-receipts}

Trạng thái sức khỏe nhân bản (replication health) hiện tại và tính đầy đủ của lịch sử là hai chỉ số tách biệt. Đối với dữ liệu có trước bằng chứng gửi nhận, hãy sử dụng [quy trình khôi phục lịch sử lưu giữ](./cluster.md#history-before-delivery-receipts). Các chẩn đoán node trong CLI và Console hiển thị cùng phạm vi bao phủ nguồn, thời điểm xác minh, số lượng khôi phục và các khoảng trống chưa được giải quyết. Các lần nhập lịch sử không cập nhật các bộ đo (gauge) hiện tại. Các bản ghi chủ đích nằm ngoài thời hạn lưu trữ vẫn có thể nhận diện được trong các kho lưu trữ nguồn được bảo toàn; chúng không bị báo cáo là lỗi truyền tải.

Một lần khôi phục sau đó sẽ giữ nguyên bản kiểm toán đầu tiên và liên kết một bằng chứng đã cam kết mới tới đúng dấu vân tay khoảng trống (gap fingerprint) của nó. Hệ thống chẩn đoán phân biệt giữa phát hiện đã được giải quyết với phần lịch sử vẫn chưa rõ. Hãy nhóm các stack frame lặp lại vào các báo cáo lỗi trước khi đếm sự kiện; một stack trace thuần túy hoặc một tiêu đề chỉ có giờ trong ngày không thể được định ngày từ thời điểm kiểm toán. Các dấu thời gian tuyệt đối lân cận có thể thiết lập ngữ cảnh, nhưng tự thân chúng không cung cấp thời điểm sự kiện chính xác.

## Xem thêm {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — chi tiết phía producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — lưu trữ và chuyển tiếp (store-and-forward) cho các producer ngoại tuyến
- [`titan-health`](../titan/modules/health.mdx) — framework chỉ báo sức khỏe
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Kiến trúc](./architecture.md) — vị trí của các pipeline này
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
