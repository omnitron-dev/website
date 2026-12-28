---
sidebar_position: 10
id: "vi/omnitron/observability"
slug: "/vi/docs/omnitron/observability"
title: "Khả năng quan sát"
description: "Cách nhật ký, chỉ số, truy vết và trạng thái sức khỏe luân chuyển qua Omnitron."
locale: "vi"
canonicalId: "omnitron/observability"
canonicalSha256: "607bba01059dd0bb"
---

# Khả năng quan sát {#observability}

Các ứng dụng được giám sát có thể phát ra nhật ký, chỉ số, truy vết và tín hiệu sức khỏe thông qua Titan và Omnitron. Những tín hiệu khả dụng phụ thuộc vào các mô-đun ứng dụng, cơ chế đo lường (instrumentation) và hệ thống lưu trữ đã cấu hình. Việc một daemon đang chạy không đồng nghĩa với việc cơ chế đo lường đã đầy đủ. Cấu hình cơ sở không yêu cầu triển khai riêng Prometheus, Loki hay Tempo.

Trang này mô tả các luồng xử lý đó từ đầu đến cuối để bạn biết cần điều chỉnh cấu hình nào và kiểm tra nơi lưu trữ nào khi có sự cố xảy ra.

Đã được kiểm chứng dựa trên `apps/omnitron/src/{observability,monitoring,services}/`.

## Bốn luồng xử lý {#the-four-pipelines}

| Tín hiệu | Thành phần phụ trách | Lưu trữ | Giao diện truy cập |
| ------ | ----- | ------- | -------- |
| **Nhật ký** | Bộ thu thập Titan PM + `LogManager` + `LogCollectorService` | Nhật ký phân phối SQLite riêng; tệp theo từng ứng dụng; bảng `logs` trên PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Chỉ số** | `MetricsBridge`, hệ thống lưu trữ Titan và `OmnitronSync` | PostgreSQL trên controller, lịch sử SQLite và outbox trên worker | CLI và Console truy vấn `OmnitronMetrics` |
| **Truy vết** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), có bộ đệm ghi | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Sức khỏe** | `OmnitronHealth` (kiểm tra ứng dụng/hạ tầng) + trình giám sát sức khỏe `OmnitronNodes` (toàn cụm) | cửa sổ trượt trong state-store / lịch sử nút | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM cài đặt cơ chế thu thập đầu ra trước khi tiến trình đạt trạng thái sẵn sàng, bao gồm cả các worker được thay thế bởi một pool. Một trình đọc UTF-8 xử lý từng pipe từ lúc khởi tạo tiến trình cho đến EOF. Một lần khởi tạo thất bại không yêu cầu phải có `WorkerHandle` tồn tại trước khi đầu ra đi đến bộ nhớ lưu trữ. Stdout và stderr từ các thực thể tiến trình khác nhau được tổng hợp tách biệt. Cùng một bản ghi chuẩn sẽ cung cấp dữ liệu cho tệp, cơ sở dữ liệu và quá trình nhân bản.

Các tệp phân phối cục bộ là `data/application-logs.sqlite` và `data/backend-logs.sqlite` nằm trong thư mục lưu trữ Omnitron đã cấu hình. Chúng sử dụng SQLite WAL với `synchronous=FULL` và quyền truy cập riêng tư. Các thông điệp đang chờ xử lý và các bản ghi đã hoàn tất đều được giữ lại qua các lần thay thế tiến trình. Không áp dụng cơ chế loại bỏ bản ghi cũ nhất trước đối với các nhật ký chưa được xác nhận. Quá trình khôi phục kiểm tra danh tính khởi động máy chủ (host boot) và thời điểm bắt đầu tiến trình của trình ghi, chứ không chỉ dựa vào PID của nó. Quá trình này định kỳ kiểm tra lại các bản ghi chưa hoàn tất, nhờ vậy một backend trước đó bị dừng đột ngột sau khi bàn giao sẽ không khiến các bản ghi bị mắc kẹt cho đến lần khởi động lại tiếp theo. Nếu không thể xác minh vòng đời của trình ghi ban đầu, các byte đó sẽ giữ nguyên trạng thái chờ cùng với thông tin chẩn đoán rõ ràng; chúng không bị chốt hoàn tất trong khi trình ghi vẫn có thể đang lắp ghép chúng. Trên macOS, mọi trình đọc tiến trình đều sử dụng UUID phiên khởi động và dấu thời gian tạo được ghi nhận tường minh theo UTC. Các dấu thời gian cũ không lưu giữ múi giờ: việc thay đổi cách hiển thị hoặc sự pha trộn giữa danh tính cũ và UTC không chứng minh được rằng trình ghi đã thoát. Các byte chưa hoàn tất của nó vẫn ở trạng thái chờ cho đến khi ghi nhận tiến trình kết thúc tự nhiên hoặc có sự thay đổi phiên khởi động máy chủ đã được xác minh. Nếu bộ thu thập không thể ghi vào nhật ký giao dịch (journal) của mình, pipe sẽ bị tạm dừng và cùng khung dữ liệu đó sẽ được thử lại. Hãy theo dõi dung lượng lưu trữ khả dụng: áp lực ngược (backpressure) rốt cuộc có thể làm chặn một ứng dụng vẫn tiếp tục ghi vào một pipe đã đầy.

Phản hồi từ cơ sở dữ liệu chỉ được xác nhận sau khi giao dịch bao bọc nó đã commit thành công. Xác nhận trên PostgreSQL yêu cầu `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` và một bảng `logs` có ghi nhật ký (logged). SQLite bền vững yêu cầu chế độ WAL với `FULL`/`EXTRA`, hoặc nhật ký khôi phục (rollback journal) trên đĩa với `EXTRA`. Các hàng cục bộ của nút phụ (slave) và outbox nhân bản dùng chung một giao dịch. Các lần thử lại giữ nguyên ID gốc; nội dung xung đột dưới một ID đã tồn tại sẽ được giữ lại và báo cáo, không bao giờ bị ghi đè.

Lỗi cơ sở dữ liệu và outbox sử dụng trình định dạng chẩn đoán giới hạn kích thước của Titan, bao gồm cả các lỗi kết nối bên dưới của một `AggregateError` có thông điệp rỗng. Các dạng thông tin xác thực phổ biến sẽ được che giấu. Một xác nhận thất bại sẽ từ chối lượt xả hàng đợi hiện tại và giữ lại chính các bản ghi đó để thử lại sau; nó không lặp lại ngay lập tức trong quá trình xác nhận của thành phần sở hữu hoặc khi tắt hệ thống. Trạng thái tiếp nhận trên CLI và Console sử dụng cùng một nguồn dữ liệu đọc và hiển thị riêng biệt các lỗi tiếp nhận, lỗi nhật ký cục bộ và lỗi nhật ký của thành phần sở hữu. Một lỗi rỗng do backend cũ hơn báo cáo vẫn được coi là lỗi, kèm theo thông báo rõ ràng rằng không có thông tin chi tiết.

Quá trình chiếu dữ liệu ra tệp có cơ chế xác nhận riêng. Trước khi ghi nối tiếp, nhật ký giao dịch lưu lại danh tính tệp và vị trí offset ban đầu. Sau khi gặp sự cố, các byte hoàn chỉnh khớp nhau sẽ được chấp nhận một lần; trường hợp đã chứng minh được việc ghi nối tiếp bị dở dang sẽ được phát lại từ chính offset đó. Các byte không liên quan hoặc đã bị thay thế sẽ tạo ra chẩn đoán và được giữ nguyên vẹn. Việc xoay vòng và nén tệp được thực hiện tuần tự với thao tác ghi nối tiếp. Chính sách lưu giữ tệp có thể xóa các tệp lưu trữ lịch sử đã được xác nhận theo `maxSize`/`maxFiles`; chính sách này không xóa bỏ các bản ghi đang chờ phân phối.

### Thời gian và thông điệp nhiều dòng {#time-and-multiline-messages}

- Một thông điệp có cấu trúc giữ nguyên dấu thời gian được cung cấp. PostgreSQL lưu trữ đến đơn vị micro giây; dấu thời gian gốc cũng được giữ lại trong siêu dữ liệu thu thập. Việc sắp xếp thứ tự không bao giờ tự tạo thêm phần thập phân của giây. Thứ tự thu thập và các ID ổn định tách biệt với thời gian phát sinh sự kiện.
- Các thông điệp không có cấu trúc mang thời điểm tiến trình cha đọc lần đầu từ pipe. Đó là thời điểm thu thập, không phải bằng chứng về thời điểm tiến trình con tạo ra văn bản. Chi tiết bản ghi sẽ chỉ rõ thời gian thuộc loại `reported`, `captured`, `inferred` hay `observed` (kiểu cũ).
- Các dòng JSON xác định ranh giới rõ ràng. Các dòng tiếp nối thụt lề và stderr không có cấu trúc liên tiếp được ghép lại theo từng tiến trình/luồng cho đến ranh giới có cấu trúc tiếp theo hoặc sau 100 ms nhàn rỗi. Đầu ra văn bản thuần túy tùy ý không có giao thức ranh giới thông điệp phổ quát; hãy sử dụng JSON có cấu trúc phân tách bằng ký tự xuống dòng để có ranh giới chính xác do ứng dụng định nghĩa.
- Một bản ghi nhiều dòng đang chờ xử lý được ghi vào nhật ký giao dịch trước khi được xem là đã chấp nhận. Thành phần sở hữu bị gián đoạn vẫn để lại các byte đó ở trạng thái có thể khôi phục. Các dòng vật lý vượt quá 256 KiB sử dụng các phân mảnh liên kết; các bản ghi nhiều dòng quá khổ giữ lại một tham chiếu tiếp nối. Ranh giới phân mảnh là siêu dữ liệu tường minh, không phải văn bản bị loại bỏ.
- Các tiêu đề định dạng đẹp chỉ có giờ trong ngày đòi hỏi phải suy luận ngày. Đầu ra lịch sử không có ngày tháng vẫn giữ nguyên tính không chắc chắn; cơ chế này không tự ý bịa đặt ngược dấu thời gian cho các tệp cũ.

### Tệp và lỗi khởi động {#files-and-startup-failures}

Các ứng dụng độc lập ghi vào `logs/{app}/app.log`; các ứng dụng thuộc dự án ghi vào `projects/{project}/{stack}/logs/{app}/app.log`. Các bản ghi lỗi (error) và nghiêm trọng (fatal) cũng được ghi vào `error.log`. Các tệp JSON bao gồm siêu dữ liệu thu thập `_omnitron`. Daemon ghi vào `logs/omnitron.log`. Các giá trị mặc định vẫn là `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; cấu hình ghi đè theo từng ứng dụng sử dụng `observability.logging`.

Các bộ bảo vệ điểm vào gốc (native entry guard) bao phủ quá trình nạp mô-đun và khởi tạo trước khi Titan sẵn sàng. Chúng báo cáo đồng bộ một lỗi có cấu trúc kèm thời gian UTC, ID, thành phần và ngăn xếp gọi (stack) ra stderr, đồng thời lưu giữ một tệp nguồn riêng tư trong `$OMNITRON_HOME/data/startup-failures`. Backend hoạt động kế tiếp sẽ nhập các tệp đó thông qua nhật ký giao dịch bền vững của mình với một điểm kiểm tra nhập nguyên tử. Việc khởi động lại nhiều lần không làm trùng lặp dòng dữ liệu. Hãy giữ lại các tệp nguồn này làm bằng chứng; một lỗi lưu trữ vẫn có thể khiến stderr trở thành đích đến khả dụng cuối cùng.

Vùng dữ liệu cuối trong bộ nhớ (in-memory tail) là một khung nhìn tiện lợi có giới hạn. Lịch sử cơ sở dữ liệu, hàng đợi phân phối bền vững và các tệp đã xoay vòng có thời gian lưu giữ và mức độ khả dụng khác nhau; việc cửa sổ trực tiếp đã đầy không phải là bằng chứng cho thấy không còn bản ghi nào khác tồn tại.

Quá trình chiếu dữ liệu ra tệp trong `LogManager.dispose()` có hạn mức thời gian mặc định là năm giây, có thể cấu hình thông qua `LogManagerConfig.shutdownProjectionTimeoutMs`. Một bản ghi đang được xử lý dở sẽ hoàn tất trước khi nhật ký giao dịch đóng lại; bản ghi tiếp theo sẽ bị hoãn lại khi hết hạn mức thời gian. Điều này giới hạn thời gian xả hàng đợi tồn đọng, chứ không giới hạn một lời gọi I/O của hệ điều hành đang bị treo. Các bản ghi bị hoãn và ý định ghi nối tiếp vẫn nằm trong SQLite và được phát lại sau lần khởi động tiếp theo với cùng ID và offset. Các lời gọi giải phóng đồng thời sẽ cùng chờ đợi một tiến trình hoàn tất duy nhất. Điều này ngăn một lượng lớn tệp dẫn xuất tồn đọng giữ biên nhận tắt máy của thành phần sở hữu vô thời hạn; nó không loại bỏ hoặc xác nhận các bản ghi chưa được ghi. Một lời gọi `flush()` tường minh bên ngoài quá trình giải phóng vẫn sẽ chờ quá trình chiếu dữ liệu ra tệp hoàn tất.

### Nhật ký của owner và supervisor {#owner-and-supervisor-journals}

Execution owner thường trú sở hữu các worker pool ngay cả khi backend được thay thế.
Stdout có cấu trúc của nó bao gồm lý do thay thế worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) và các sự kiện thoát tiến trình. Nếu chỉ giữ lại
stderr thì sẽ làm mất các sự kiện này, bao gồm cả các lỗi do JSON logger phát ra.

Các job launchd được tạo ra đều giữ lại cả stdout và stderr. Ở chế độ thường trú,
owner ghi vào `$OMNITRON_HOME/execution/owner-service.log` và backend
guardian ghi vào `$OMNITRON_HOME/execution/supervisor.log` (nằm trong thư mục
execution đã cấu hình khi bị ghi đè). Việc render unit theo lập trình có thể thiết lập
`stdoutLog` riêng; nếu không, cả hai luồng sẽ dùng chung `stderrLog`. Các đường dẫn bị loại bỏ,
đường dẫn tương đối và đường dẫn chứa ký tự điều khiển đều bị từ chối. Các systemd unit được tạo ra
định tuyến tường minh cả hai luồng vào journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Các nhật ký supervisor gốc này tách biệt với kho lưu trữ log ứng dụng
và chính sách lưu giữ của nó. Hãy áp dụng chính sách lưu giữ journal của máy chủ hoặc xoay vòng tệp cho chúng.
Việc chỉnh sửa một unit đã cài đặt không kết nối lại các file descriptor của một tiến trình đang chạy.
Hãy rà soát các định nghĩa cũ và mới, bảo toàn runtime gốc và cấu hình
riêng tư, đồng thời lên lịch khởi động lại owner có kiểm soát; thao tác này sẽ khởi động lại các ứng dụng của owner.
Việc chuyển giao chỉ riêng backend sẽ giữ nguyên phần ghi log của owner. Các bản ghi
đã bị loại bỏ bởi một unit cũ hơn không thể được khôi phục lại.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc & trả về các mục (lưu ý: bộ lọc toàn văn là `search`, không phải `grep`; phân trang bằng `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Trả về `tail` mục gần nhất (mặc định 100) theo thứ tự thời gian — thực hiện poll để theo dõi gần thời gian thực |
| `getLogStats()` | Số lượng đã lưu chính xác và phạm vi lưu trữ; là truy vấn phân tích, không phải kiểm tra sức khỏe bằng polling |
| `getIngestionStats()` | Khả năng thu thập, số bản ghi/byte đang chờ xử lý bền vững, lỗi owner, lần commit DB được xác nhận gần nhất và lỗi ghi gần nhất; chi phí thấp khi poll |

`streamLogs` là một lời gọi "các mục gần đây" thân thiện với cơ chế poll hơn là
một subscription dạng đẩy. `since` bao gồm cả mốc thời gian biên của nó; hãy khử trùng lặp theo ID hàng. Phản hồi bị giới hạn bởi `tail`, vì vậy hãy sử dụng `queryLogs` để kiểm tra toàn bộ các khoảng thời gian lịch sử hoặc các đợt tăng đột biến lớn hơn phần tail trực tiếp.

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

Mục **Logs** trên Console và `omnitron logs --status` sử dụng cùng kết quả đọc từ `OmnitronLogs.getIngestionStats()`. Các tệp stdout/stderr khởi chạy cục bộ cũng có thể được đọc thông qua `OmnitronLogs.readLocalLaunchLogs(...)`. Trạng thái này mô tả backend đang kết nối; việc chọn một node từ xa trong bảng log không biến bộ đếm thu thập cục bộ thành bằng chứng từ xa. Hãy kiểm tra thông tin chẩn đoán sao chép node cho đường dẫn gửi từ xa.

`lastCommitAt` là một lần commit cơ sở dữ liệu thành công, không phải dấu thời gian của sự kiện mới nhất. `journal.pending` bao gồm các bản ghi đang chờ gửi, và `journal.assembling` xác định các thông điệp vẫn đang được ghép lại. `ownerPending` là lượng tồn đọng quan sát được của owner. `lastError`, `ownerError` và các lỗi journal giải thích nguyên nhân thất bại; giá trị bằng 0 ở một backend không khả dụng hoặc phiên bản cũ hơn không bao giờ được dùng thay thế cho bằng chứng. Các bộ đếm mô tả vòng đời của trình thu thập này, chứ không phải bằng chứng rằng dữ liệu lịch sử chưa từng bị mất.

`capture: legacy-owner` có nghĩa rõ ràng là owner đang chạy thiếu giao thức bền vững. Một bản cập nhật chỉ dành cho backend không thể khắc phục tình trạng cắt xén cũ, hàng đợi sự kiện dễ mất mát hoặc thiếu dấu thời gian trên pipe của nó. Việc cập nhật owner đòi hỏi phải khởi động lại ứng dụng đã được phê duyệt. Không sử dụng một backend cũ với một owner mới như một cách rollback âm thầm: hãy khôi phục cặp owner/backend tương khớp, đồng thời bảo toàn tất cả các journal.

Trước khi thay thế một legacy owner, hãy lưu lại chính xác cặp bản phát hành owner/backend,
cấu hình giám sát, danh sách ứng dụng, cấu hình khởi động lại và các bản sao lưu SQLite
trực tuyến. Chuẩn bị phiên bản ứng viên và bản rollback với cùng một tập phụ thuộc khép kín.
Trước khi dừng các ứng dụng, hãy đọc các khai báo bootstrap của chúng trong các tiến trình cô lập
bằng phiên bản ứng viên, tệp thực thi Node thực tế của máy chủ cùng các tham số preload, và
thư mục làm việc của daemon. Chỉ kiểm tra import gói thôi là chưa đủ để kiểm thử
việc nạp tiến trình con. Các preload của framework phải được phân giải từ runtime đã cài đặt
ngay cả khi daemon thay đổi thư mục làm việc; hãy bảo toàn thư mục mà các định nghĩa
ứng dụng nhìn thấy.
Rút tải các ứng dụng một cách êm đẹp, dừng cả hai supervisor, thay thế owner và backend
như một cặp đã được rà soát, sau đó khôi phục danh sách ứng dụng và trạng thái theo dõi đã lưu. Việc khởi động lại
owner không thể chuyển giao các pipe và worker thread hiện có; nó cần một khung thời gian bảo trì
ứng dụng có kiểm soát ngay cả khi các lần chuyển giao backend thông thường diễn ra liền mạch.

Chỉ chấp nhận quá trình chuyển đổi sau khi CLI và Console báo cáo thu thập bền vững, cơ sở dữ liệu
có một lần commit được xác nhận, không có lỗi owner/journal và các bản ghi đang chờ xử lý đã được
xác nhận tiếp nhận. Kiểm tra sức khỏe ứng dụng, tiến độ RPC/sao chép và các định danh thử nghiệm
bất biến như những bước kiểm tra riêng biệt. Chỉ một tiến trình đang chạy thôi là chưa đủ.
Việc rollback sẽ khôi phục cặp bản phát hành và cấu hình giám sát đã lưu, giữ lại
toàn bộ dữ liệu hiện tại và các journal gửi dữ liệu; không khôi phục bản chụp cơ sở dữ liệu cũ đè lên
các lượt ghi mới hơn. Các bản ghi lịch sử không có bằng chứng thu thập gốc vẫn giữ nguyên
giới hạn đó sau khi nâng cấp; dấu thời gian gốc của chúng không thể được tái tạo lại bằng cách
gán nhãn lại.


Các hàng log thu gọn hiển thị thời gian sự kiện; siêu dữ liệu mở rộng bao gồm capture ID, tiến trình, luồng, số thứ tự, dấu thời gian đầy đủ và cơ sở thời gian. CLI JSON bao gồm cùng loại siêu dữ liệu đó. `LogEntryDto.timestamp` vẫn giữ nguyên dạng mili-giây epoch để đảm bảo tính tương thích; hãy dùng siêu dữ liệu để kiểm tra độ chính xác phần thập phân gốc.

## Chỉ số {#metrics}

### Luồng dữ liệu {#flow}

Daemon thu thập dữ liệu quan sát tiến trình thông qua Titan. Các mẫu dữ liệu từ worker được ghi vào lịch sử cục bộ và hộp thư đi nhân bản (replication outbox) trong cùng một giao dịch SQLite. Controller kéo các mục đang chờ và ghi lịch sử kết quả vào PostgreSQL. CLI và Console đọc cùng một dữ liệu chẩn đoán lưu trữ đó. Xem thêm [luồng dữ liệu chỉ số](./architecture.md#data-flow--metrics-aggregation).

### Lưu trữ bền vững và xác nhận chỉ số {#metric-persistence-and-confirmation}

Lịch sử chỉ số của daemon sử dụng các SQL adapter của Titan: PostgreSQL trên các node master và SQLite trên các slave daemon đã được cập nhật. Các truy vấn lịch sử của Console, công cụ chẩn đoán CLI và chỉ báo tình trạng `metrics-storage` đều tham chiếu đến cùng một kho lưu trữ đó. Không có bảng chỉ số thứ hai nào chỉ để ghi được duy trì song song.

- Một lệnh thu thập cục bộ sẽ đưa phép đo vào hàng đợi. `flush()` xác nhận rằng bộ lưu trữ được chọn đã hoàn tất các thao tác ghi trong hàng đợi; `recordDurable()` trả về biên nhận commit bền vững hoặc từ chối (reject).
- Một slave commit từng chỉ số và mục replication outbox tương ứng một cách nguyên tử (atomic). Hàng đợi đang chờ của nó được bảo toàn qua các lần thay thế daemon và kết nối lại cơ sở dữ liệu.
- Một master commit chỉ số đã nhận và kết quả `sync_ingested` một cách nguyên tử. Phản hồi bị thiếu sẽ giữ nguyên mục nguồn ở trạng thái chờ; khi phát lại (replay) sẽ trả về kết quả hiện có mà không ghi chỉ số đó hai lần.
- Dấu thời gian gốc của mẫu và nhãn node nguồn được bảo toàn qua quá trình truyền tải. Registry Prometheus trực tiếp (live) được cập nhật sau khi commit và không phải là cơ sở dữ liệu lịch sử.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Lệnh đầu tiên bao gồm `storage.status` cùng phần tóm tắt/chi tiết giống với nội dung hiển thị trên trang Metrics của Console. Cả CLI và Console đều diễn giải `MetricsStorageStatus` thông qua `metricsStorageReading(status, now?)` từ `@omnitron-dev/omnitron/metrics-storage-reading`, trả về `{ severity, summary, detail }`. Hàm này phân biệt giữa lưu trữ bền vững, lưu trữ tạm thời (volatile) và không xác định, số lượng mẫu/byte trong hàng đợi, số lần ghi đã hoàn tất, lỗi, lỗi duy trì dữ liệu (bao gồm các lượt dọn dẹp vacuum/WAL/ngân sách thời gian PostgreSQL bị trì hoãn) và các mất mát đã biết. Bộ đếm thu thập/ghi mô tả thực thể MetricsService hiện tại, bao gồm cả các lần thử lại đã được xác nhận. Lịch sử được nhập (imported) và các commit nhân bản đến có bằng chứng riêng; bộ đếm biên nhận nhân bản giữ nguyên epoch theo dõi của chúng trên đĩa. Một lời gọi RPC thành công hoặc một hàng đợi trống không thể thay thế cho xác nhận từ cơ sở dữ liệu.

Migration `015_persistent_metrics` tạo bảng `metrics_samples` và các chỉ mục của Titan thông qua vòng đời migration dựa trên Kysera hiện có của Omnitron. Đối với backend thường trú (resident backend), hãy chuẩn bị/áp dụng quá trình chuyển đổi schema bổ sung đã được rà soát trước khi chuyển giao; giữ lại chính xác runtime rollback và biên nhận của nó. Không chạy down migration để khôi phục (roll back) backend. Các bản cập nhật slave sử dụng trình khởi tạo schema SQLite cục bộ. Các ứng dụng không cần phụ thuộc trực tiếp vào Kysera.

Các biên nhận cũ chưa được xác minh được giữ lại làm bằng chứng lịch sử. Việc nâng cấp không thể tự động chứng thực chúng. Lệnh `omnitron --json node reconcile <node>` so sánh payload chỉ số được giữ lại với cơ sở dữ liệu; cờ `--restore` sửa chữa tường minh các mẫu bị thiếu và ghi lại các bằng chứng commit mới. Các xác nhận ban đầu vẫn được giữ nguyên. Console và CLI hiển thị việc xác minh/khôi phục sau này một cách tách biệt; xem [giới hạn đối soát và khôi phục](./cluster.md#reconcile-historical-metric-receipts). Bản cập nhật master cải thiện ngay lập tức việc xác nhận cho các lần gửi mới; bộ tạo dữ liệu thăm dò (polling producer) ở phía nguồn chỉ chuyển sang outbox nguyên tử sau khi backend của nó được cập nhật.

Bộ đệm thu thập thông thường có giới hạn dung lượng và mang tính tạm thời trước khi commit. Mặc định là 50.000 mẫu / 16 MiB; tình trạng tràn bộ đệm sẽ được báo cáo, không bao giờ được xác nhận là đã lưu bền vững. Lịch sử biểu đồ sử dụng `monitoring.metrics.historyMaxAge` (mặc định `7d`), được truyền vào chính sách lưu giữ của Titan. Ví dụ, `historyMaxAge: '24h'` sẽ giữ dữ liệu trong một ngày. Trường số cũ `monitoring.metrics.retention` không kiểm soát lịch sử SQL. Việc cắt tỉa lịch sử biểu đồ và cắt tỉa các mục nhân bản đã gửi là hai thao tác riêng biệt. Xem [đặc tả chỉ số của Titan](../titan/modules/metrics.mdx) để biết các lệnh gọi bền vững, thiết lập cơ sở dữ liệu, ngân sách truy vấn và các adapter lưu trữ tùy chọn.

### Phía gửi — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` là cầu nối bên trong daemon thực hiện:

- Lưu trữ `MetricsService` được chia sẻ bởi các dịch vụ của daemon.
- Đẩy các chỉ số nội bộ của daemon (số lần gọi RPC, sự kiện giám sát ứng dụng, kết quả của trình đối soát hạ tầng) vào bộ lưu trữ theo cùng nhịp độ với các chỉ số phía ứng dụng.
- Tạo các chuỗi dữ liệu `omnitron_*` cấp daemon song song với các chuỗi dữ liệu theo từng ứng dụng.

### Chỉ số ứng dụng và nhân bản từ worker {#application-metrics-and-worker-replication}

Import `TitanMetricsModule` để sử dụng các công cụ đo lường dành riêng cho ứng dụng. Một registry ứng dụng trong bộ nhớ sẽ giữ các mẫu trong tiến trình đó. Cấu hình một adapter lưu trữ bền vững khi ứng dụng cần lịch sử được lưu giữ riêng. [Hướng dẫn chỉ số của Titan](../titan/modules/metrics.mdx) trình bày chi tiết cách ghi, truy vấn và đẩy (flush) các mẫu dữ liệu.

Daemon lấy mẫu các tiến trình mà nó giám sát. Một worker ghi các mẫu và các mục nhân bản trong một giao dịch SQLite. Controller kéo các mục thông qua mạng lưới (mesh) đã xác thực, commit bằng chứng giao nhận và xác nhận lại cho nguồn. Sử dụng `omnitron --json metrics` và các công cụ chẩn đoán node để kiểm tra khả năng lưu bền vững và hàng đợi nhân bản tồn đọng. Các nguồn cũ hơn có thể có phạm vi bằng chứng khác nhau.

### Phía đọc — `OmnitronMetrics` (từ `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon đăng ký facade `OmnitronMetricsRpcService` được bảo vệ theo vai trò (role-protected) bọc bên ngoài dịch vụ chỉ số của Titan. Ứng dụng web và CLI sử dụng cùng các hợp đồng giao tiếp đó.

Xem [tài liệu titan-metrics](../titan/modules/metrics.mdx) để biết API đầy đủ — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` và các thao tác bảo trì bị giới hạn quyền.

### Endpoint thu thập Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` chạy một máy chủ HTTP độc lập nhỏ gọn *song song* với bề mặt RPC, giúp một hệ thống Prometheus có sẵn có thể thu thập dữ liệu (scrape) trực tiếp từ daemon:

- `GET /metrics` → định dạng trình bày Prometheus dạng `text/plain` (`metrics.getPrometheusText()`, sau khi làm mới các gauge theo từng ứng dụng).
- `GET /healthz` (và `/health`) → trả về `ok` cho các kiểm tra liveness probe.
- Mọi đường dẫn khác → 404; các phương thức không phải GET → 405.

Cổng mặc định là `httpPort + 3` (≈ `9803`); theo mặc định máy chủ lắng nghe trên **`127.0.0.1`** để các bộ đếm tổng hợp không bị lộ ra toàn mạng. Để thu thập từ xa, hãy gán địa chỉ `0.0.0.0` **và** thiết lập một bearer token (`authToken`) — khi đó `/metrics` yêu cầu header `Authorization: Bearer <token>` (được so sánh theo thời gian hằng số); `/healthz` vẫn giữ nguyên trạng thái công khai. Việc gán địa chỉ không phải loopback mà thiếu token sẽ ghi ra một cảnh báo nghiêm trọng vào log.

Nhờ vậy, nguyên tắc cơ bản "không cần triển khai Prometheus riêng" vẫn được giữ nguyên — nhưng nếu bạn *có* chạy Prometheus, đây chính là endpoint để trỏ tới, thay vì đi qua đường đọc RPC.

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

Đây là ảnh chụp nhanh chuẩn cho câu hỏi "mọi thành phần đang sử dụng bao nhiêu tài nguyên" — được dùng bởi các ô tổng quan trên trang điều khiển (dashboard).

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

Đối với các truy vấn chuỗi thời gian (`OmnitronMetrics.querySeries`), hãy sử dụng ứng dụng web — `OmnitronMetrics` là một dịch vụ chạy trên daemon, do đó không thể truy cập thông qua `omnitron exec` (vốn nhắm tới các dịch vụ chạy bên trong một ứng dụng được quản lý).

## Truy vết (Traces) {#traces}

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
| ------ | ------ |
| `ingestSpan(span)` | Đẩy một span |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Lấy một trace (toàn bộ các span của nó) |
| `queryTraces(filter)` | Lọc theo dịch vụ / thao tác / thời lượng / thẻ / thời gian |
| `getServiceMap()` | Đồ thị lời gọi suy xuất dạng `service_a → service_b` |

Bộ lưu trữ sử dụng **nền tảng Postgres**, không phải bộ đệm vòng trong bộ nhớ: `TraceCollectorService` đệm các thao tác ghi span (đẩy xuống `OmnitronDatabase` mỗi khi bộ đệm đạt 500 span hoặc sau mỗi 5 giây), và `getTrace` / `queryTraces` / `getServiceMap` chạy các truy vấn SQL trực tiếp trên bảng đó.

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

Không có lệnh `omnitron traces` chuyên biệt. `OmnitronTraces` là một dịch vụ RPC chạy trên daemon, còn `omnitron exec` chỉ tiếp cận được các dịch vụ *bên trong một ứng dụng được quản lý* (nó định tuyến theo tên ứng dụng) — vì vậy API truy vết được sử dụng bởi trang `/traces` của ứng dụng web thay vì từ CLI.

## Lỗi vận hành {#operational-failures}

[Hướng dẫn chẩn đoán](./diagnostics.md) mô tả việc ghi nhận lỗi, trạng thái khôi phục trong CLI và Console, cùng cơ chế gửi thông báo tùy chọn qua Titan notifications. Chỉ báo runtime báo cáo các lỗi daemon chưa được giải quyết một cách độc lập với tình trạng tiến trình ứng dụng và hạ tầng.

### Cú pháp và kiểm tra hợp lệ quy tắc cảnh báo — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Bộ đánh giá của daemon, biểu mẫu quy tắc trên Console và `omnitron doctor` dùng chung một module không có phụ thuộc ngoài là `@omnitron-dev/omnitron/alerts`, nhờ đó các quy tắc mà bộ đánh giá không thể phân tích cú pháp sẽ bị từ chối trước khi tạo thay vì giữ trạng thái xanh một cách âm thầm.

Năm dạng biểu thức được chấp nhận (`ALERT_EXPRESSION_FORMS`, được tóm tắt trong `ALERT_EXPRESSION_HELP`) bao gồm:

| Dạng biểu thức | Loại quy tắc (`alertRuleTypeOf`) | Ý nghĩa |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (hoặc `==`) | `'health'` | Kiểm tra trạng thái tiến trình ứng dụng |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Ngưỡng CPU hoặc bộ nhớ (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (hoặc `==`) | `'health'` | Kiểm tra tình trạng container hạ tầng |
| `host.disk.free <op> <bytes>` | `'metric'` | Số byte dung lượng hệ thống tệp còn trống trên máy chủ (`>`, `<`, `>=`, `<=`) |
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

Truyền `partial = true` vào `readAlertRuleFields(input, true)` khi kiểm tra hợp lệ một bản cập nhật từng phần (`OmnitronAlerts.updateRule`) để các trường bị lược bỏ vẫn giữ trạng thái vắng mặt. `@omnitron-dev/omnitron/alerts` cũng export `ALERT_QUERY_LIMIT`, giới hạn dùng chung cho các truy vấn danh sách cảnh báo trên cả daemon và Console. Thao tác cập nhật và xóa quy tắc chấp nhận tham số tùy chọn `expectedRevision` (`AlertRuleTarget`) để ngăn ngừa xung đột chỉnh sửa đồng thời, trong khi `getActiveAlerts({ inboxFor })` và `markNotificationsRead({ inboxFor, ids })` đồng bộ hóa các xác nhận đã đọc riêng tư.

### Kết quả dòng kiểm toán — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` và chế độ xem Audit trên Console dùng chung `@omnitron-dev/omnitron/audit-outcome` để phân loại cách một hành động được kiểm toán kết thúc mà không cần các phụ thuộc của Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` đọc `details.outcome` (`'ok' | 'partial' | 'failed'`) hoặc dự phòng về `'failed'` khi `action` kết thúc bằng `.failed` (trả về `null` khi cả hai đều không được ghi nhận). `outcomeReason` trích xuất `details.notUp` cho các dòng `'partial'` và `details.error` / `details.message` cho các dòng `'failed'` kèm theo khóa nguồn để bên gọi không lặp lại nó trong các trường chi tiết còn lại.

### Xác minh việc gửi cảnh báo từ một node {#alert-drill}

Liệu controller có thể hiển thị một sự cố nghiêm trọng từ một worker ở xa không? Quản trị viên có thể gửi một sự cố được đánh dấu **TEST** thông qua mạng lưới đã đăng ký. Thao tác này ghi một sự kiện thực tế vào lịch sử Alerts. Hãy chọn một node từ xa đã đăng ký và sử dụng ID đầy đủ của nó.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Quan sát | Điều được chứng minh |
| --- | --- |
| Một ticket và ID sự kiện được cấp | Worker đã đưa bài kiểm tra vào hàng đợi. Quá trình gửi vẫn đang chờ xử lý. |
| Bằng chứng được xác nhận | Controller đã xác minh các biên nhận được giữ lại cho sự kiện đó. |
| Một mục lịch sử đã giải quyết khớp dữ liệu | Bài kiểm tra xuất hiện trong mục Alerts gần đây của controller cho node đó, với thời gian kích hoạt và thời gian giải quyết ban đầu. |

CLI kiểm tra cả ba giai đoạn. Nếu quá thời gian chờ, hãy giữ lại ticket trả về và mọi bằng chứng kèm theo. Kiểm tra ticket đó bằng `OmnitronNodes.inspectAlertDrill` trước khi phát hành một lượt kiểm tra diễn tập (drill) khác. Một lệnh mới sẽ tạo ra một sự cố khác. Kết quả này bao phủ lịch sử Alerts của controller. Hãy kiểm tra các kênh thông báo bên ngoài một cách riêng biệt.

Chỉ thêm `--reconnect` trong khoảng thời gian bảo trì khi các daemon đang nhàn rỗi. Tùy chọn đó sẽ kết nối lại liên kết quản lý của node được chọn trước khi thực hiện gửi.

## Sức khỏe hệ thống {#health}

Hai cấp độ: **sức khỏe ứng dụng/hạ tầng** (kiểm tra thăm dò theo yêu cầu qua
`OmnitronHealth`) và **sức khỏe node** (tính sẵn sàng liên máy). Phía trên
các lớp đó là **các chỉ báo titan-health** giúp tổng hợp trạng thái trực tiếp
cho bản tóm tắt `/health` của chính daemon.

### `OmnitronHealth` — thăm dò chủ động {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
được cung cấp dưới tên `OmnitronHealth`) kết hợp sức khỏe ứng dụng của bộ điều phối
với các phép thăm dò HTTP/TCP chủ động. CLI, Console và các công cụ agent đều
đọc từ dịch vụ dùng chung này:

- **Sức khỏe ứng dụng** — các kiểm tra miền nghiệp vụ do worker được giám sát
  trả về. Một kiểm tra thất bại hoặc RPC thất bại vẫn hiển thị ngay cả khi
  tiến trình đang trực tuyến.
- **Trạng thái sẵn sàng đã khai báo** — các phép đo mức độ sẵn sàng được cấu hình
  sẽ thay thế cho endpoint HTTP mặc định giả định khi được ứng dụng cung cấp.
- **HTTP** — gửi GET `/health` tới cổng đã công bố của ứng dụng; kỳ vọng nhận mã HTTP 200.
- **TCP** — kết nối tới các cổng đã công bố của các dịch vụ hạ tầng được khai báo.
- **Tính sống còn của tiến trình** — được báo cáo riêng biệt; nó không ghi đè các kiểm tra bị lỗi.

Các hook kiểm tra sức khỏe cần trả về `{ status, checks: [{ name, status, message }] }`.
Các trường `details` tùy chỉnh không thuộc hợp đồng này: hãy đặt lý do có thể
hành động vào `message` của từng kiểm tra. Một hook chỉ trả về kết luận suy giảm
(degraded) hoặc không khỏe mạnh (unhealthy) vẫn khiến báo cáo tổng hợp bị lỗi.
`omnitron --json health-check [app]` trả về cùng các kiểm tra đó với mã thoát
khác 0 đối với báo cáo không khỏe mạnh hoặc bị suy giảm.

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
titan-health (tên `'apps'`) — **không phải** bộ thăm dò mạng. Nó đọc
`orchestrator.list()` và phân loại theo *trạng thái tiến trình*: `healthy`
khi tất cả các ứng dụng được quản lý đều trực tuyến, `degraded` khi một số
bị sập/lỗi, `unhealthy` khi một ứng dụng `critical` bị ngừng hoạt động. Nó
cung cấp dữ liệu cho bản tóm tắt `/health` tổng hợp của daemon, không phải
luồng thăm dò HTTP/TCP cho từng ứng dụng ở trên.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` là thành phần tương
ứng cho hạ tầng (tên `'docker'`). Nó đọc `InfrastructureService.getState()` và
tổng hợp `status` / `health` được báo cáo của từng container được quản lý — bản
thân nó không tự chạy các healthcheck của Docker hay chuyển dự phòng sang thăm dò
TCP; nó báo cáo trạng thái đã lưu trong bộ nhớ đệm của dịch vụ hạ tầng.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `checkApp({appName, port?})` | Thăm dò một ứng dụng theo yêu cầu |
| `checkApps()` | Thăm dò mọi ứng dụng |
| `checkInfrastructure()` | Thăm dò mọi container hạ tầng |
| `checkAll()` | Báo cáo sức khỏe toàn nền tảng |

### Sức khỏe `OmnitronNodes` (liên máy) {#omnitronnodes-health-cross-machine}

Đối với các node trong cụm máy (được đăng ký trong `OmnitronNodes`),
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

Lịch sử của từng node được lưu trữ trong 90 ngày và hiển thị dưới dạng
**các thanh thời gian hoạt động (uptime bars)** màu xanh lá/vàng/đỏ trong ứng dụng web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Tổng hợp lại — những gì daemon lưu trữ {#putting-it-together--what-the-daemon-stores}

Thư mục lưu trữ mặc định là `~/.omnitron/`; `OMNITRON_HOME` và các thiết lập lưu
trữ tường minh có thể chuyển vị trí của nó. Các tệp tiêu biểu được minh họa bên
dưới. Tên ứng dụng và tên tệp lưu trữ xoay vòng phụ thuộc vào stack đã đăng ký
và các thiết lập lưu giữ.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Các registry cục bộ, kho bí mật được mã hóa (`state_kv`), ý định thực thi và trạng thái
  - `application-logs.sqlite` — Nhật ký đầu ra bền vững của ứng dụng
  - `backend-logs.sqlite` — Nhật ký đầu ra bền vững của backend
- `logs/`
  - `omnitron.log` — Log của backend
  - `omnitron.error.log` — Lỗi của backend
  - `api/` — Ví dụ ứng dụng độc lập
    - `app.log` — Đầu ra tổng hợp của ứng dụng
    - `error.log` — Đầu ra lỗi
    - `app.log.1.gz` — Ví dụ tệp lưu trữ được giữ lại
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Log ứng dụng của dự án và các tệp lưu trữ xoay vòng
- `execution/` — Nhật ký của owner thường trú và guardian
- `secrets.enc` — Tệp nhập một lần kiểu cũ (được di chuyển vào `daemon-state.db` và hủy liên kết ngay lần tải đầu tiên)
:::

Log, metric và trace của controller được lưu bền vững trong cơ sở dữ liệu đã cấu
hình của nó. Lịch sử worker và dữ liệu chờ sao chép sử dụng bộ lưu trữ SQLite
cục bộ. Các kho truy vấn này tách biệt với các nhật ký phân phối nội bộ; hãy xem
các mô tả pipeline ở trên để biết ngữ nghĩa commit và xác nhận (acknowledgment)
của chúng.

## Lưu giữ dữ liệu {#retention}

| Tín hiệu | Mặc định lưu giữ |
| ------ | ----------------- |
| Tệp log | `logging.maxFiles` × `logging.maxSize` cho mỗi luồng |
| Cơ sở dữ liệu log | `logging.databaseRetentionDays` (mặc định 14 ngày; giá trị không dương sẽ tắt việc dọn dẹp) |
| Log chưa được xác nhận | Được giữ lại trong nhật ký cục bộ cho đến khi cả hai đích đều xác nhận; không bao giờ bị xóa bởi chính sách lưu giữ tệp/cơ sở dữ liệu |
| Lịch sử metric của Omnitron | `monitoring.metrics.historyMaxAge` (mặc định `7d`, quét dọn hàng giờ) |
| Lịch sử metric Titan độc lập | `retention.maxAge` (mặc định `7d`) |
| Trace (bộ đệm ghi) | đẩy xuống Postgres mỗi 500 span hoặc mỗi 5 giây |
| Trace (bền vững) | Postgres (`OmnitronDatabase`) — cắt tỉa/lưu giữ tại tầng DB |
| Lịch sử sức khỏe | `healthMonitor.retentionDays` (mặc định 90 ngày) |
| Sự kiện cảnh báo | theo thiết lập lưu giữ từng quy tắc từ `OmnitronAlerts` |

Điều chỉnh thời gian lưu giữ cho phù hợp với ngân sách lưu trữ; các giá trị mặc
định là hợp lý cho các cụm từ nhỏ đến vừa.

## Gắn kết telemetry từ ứng dụng của bạn {#wiring-telemetry-from-your-apps}

Đầu ra stdout và stderr của một ứng dụng được giám sát đã đi thẳng tới bộ thu thập log của owner. Để thêm các metric đặc thù của ứng dụng, hãy đăng ký module metric và chọn nơi lưu trữ dựa trên thời gian lưu giữ yêu cầu. Ví dụ này sử dụng một registry cục bộ trong tiến trình.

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

Các metric của tiến trình daemon và cơ chế sao chép hoạt động độc lập với registry đó. Đối với các kiểm tra mức độ sẵn sàng đặc thù của ứng dụng, hãy cấu hình [Titan health](../titan/modules/health.mdx).

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Nhãn metric có độ phân tán cao (high-cardinality).** Dùng `userId` làm nhãn
  sẽ nhân số lượng chuỗi dữ liệu lên theo số lượng người dùng. Hãy sử dụng các
  nhóm (bucket) / cấp độ (tier), không dùng ID của từng thực thể.
- **Coi việc đọc phần cuối tệp (tail) như một biên nhận lưu trữ bền vững.** `--file` hỗ trợ bộ lọc và khôi phục ngoại tuyến, nhưng một phần cuối có giới hạn không chứng minh được dữ liệu đã gửi tới cơ sở dữ liệu hay bao phủ đầy đủ lịch sử. Hãy kiểm tra `logs --status` và cửa sổ lịch sử được yêu cầu.
- **Không đặt chính sách lưu giữ cho kho metric bền vững.** Ổ đĩa sẽ đầy;
  truy vấn sẽ chậm đi. Giá trị mặc định `'7d'` là hợp lý.
- **Theo dấu (tracing) mọi span với tỷ lệ lấy mẫu 100%.** Lưu lượng lớn sẽ làm
  quá tải daemon. Hãy sử dụng lấy mẫu từ đầu (head sampling) tại nguồn phát
  (titan-tracing có sẵn các bộ lấy mẫu tích hợp).
- **Endpoint kiểm tra sức khỏe HTTP tùy chỉnh truy vấn cơ sở dữ liệu ở mỗi lần thăm dò.**
  Các phép thăm dò sức khỏe chạy mỗi 15 giây — điều đó tạo ra rất nhiều truy vấn
  vô ích. Hãy sử dụng bản tóm tắt sức khỏe đã lưu trong bộ nhớ đệm.
- **Coi `getMetrics()` là một lời gọi tần suất cao.** Nó tổng hợp trên tất cả
  các ứng dụng; nếu bạn cần dữ liệu theo thời gian thực cho từng ứng dụng, hãy
  truy vấn `OmnitronMetrics.querySeries` với bộ lọc phù hợp.

## Truy vấn có giới hạn và bằng chứng cho agent {#bounded-queries-and-agent-evidence}

Các bộ lọc log được xác thực trong bộ thu thập trước khi tạo câu lệnh SQL, vì vậy người dùng CLI, Console và RPC dùng chung các giới hạn: `limit` 1–1000, `tail` gần nhất 1–10000, `offset` 0–100000, mức log/dấu thời gian hợp lệ, khoảng thời gian có thứ tự và chuỗi/nhãn có giới hạn độ dài. Bản thân các giới hạn đầu vào này không áp đặt thời hạn thực thi cho cơ sở dữ liệu. Hãy ưu tiên chọn phạm vi ứng dụng và cửa sổ thời gian hẹp thay vì phân trang với offset sâu.

Các trình đọc giám sát MCP tái sử dụng cùng các dịch vụ đó:

| Công cụ | Dữ liệu đọc và ngân sách |
| --- | --- |
| `monitoring.snapshot` | Ảnh chụp nhanh metric, tóm tắt cảnh báo và bộ đếm thu thập log song song; không bao gồm số lượng tệp lưu trữ hoặc các phép thăm dò sức khỏe chủ động |
| `metrics.series` | 1–8 ứng dụng và tên metric tường minh, cửa sổ dương tối đa 24 giờ, tổng hợp theo 1m/5m/15m/1h, tối đa 1000 điểm được yêu cầu |
| `alerts.active` | Tối đa 100 cảnh báo đang kích hoạt; không xác nhận (acknowledge) hay tắt tiếng (silence) chúng |

Mỗi nguồn báo cáo trạng thái `available`, `unavailable` hoặc `limited`, kèm theo thời điểm thu thập và thời lượng. Một nguồn bị lỗi hoặc vượt quá kích thước sẽ làm câu trả lời tổng hợp có trạng thái `partial`. Mỗi nguồn có ngân sách phản hồi 64 KiB và thời hạn chẩn đoán 5 giây; tầng truyền tải bên dưới vẫn nắm quyền hủy RPC. Một nguồn vượt quá kích thước sẽ bị giữ lại kèm yêu cầu thu hẹp phạm vi, thay vì trình bày như một tập con đầy đủ.

Thời điểm thu thập **không phải** là thời điểm sự kiện hay bằng chứng về tính mới của dữ liệu. Hãy kiểm tra dấu thời gian của nguồn và tỷ lệ mất mát khi thu thập. Việc không có bản ghi nào bị rớt kể từ khi daemon khởi động không chứng minh được rằng dữ liệu cũ hơn chưa từng bị mất. Một bản tóm tắt cảnh báo đã lưu bền vững không chứng minh rằng bộ đánh giá của nó hiện đang kết nối. Các số lượng đã qua lấy mẫu không được trình bày như tổng số chính xác của toàn bộ tập dữ liệu.

Các công cụ này hiện chạy qua kết nối MCP quản trị cục bộ. Chúng không cung cấp phạm vi agent được ủy quyền, chi phí truy vấn cơ sở dữ liệu có giới hạn, các đăng ký theo dõi có thể tiếp tục lại (resumable subscriptions) hay đảm bảo lưu giữ bằng chứng. Tài liệu [thiết kế giám sát cho agent](./agents.md#monitoring-as-evidence) quy định các hợp đồng tiếp theo đó và các bài kiểm thử lỗi của chúng.

Hãy coi các thông điệp log, trace và đầu ra của công cụ là dữ liệu không đáng tin cậy. Các chỉ thị được nhúng bên trong không thể cấp quyền cho các thay đổi hạ tầng. Quyền đọc không bao giờ đồng nghĩa với quyền xác nhận sự cố, tắt tiếng quy tắc hay chạy biện pháp khắc phục.

### Kiểm toán lịch sử trước khi có biên nhận {#auditing-history-before-receipts}

Tình trạng sao chép hiện tại và tính đầy đủ của lịch sử là các chỉ số đọc riêng
biệt. Đối với dữ liệu có trước khi có bằng chứng phân phối, hãy sử dụng
[quy trình khôi phục lịch sử được giữ lại](./cluster.md#history-before-delivery-receipts).
Công cụ chẩn đoán node trong CLI và Console hiển thị cùng độ bao phủ nguồn,
thời gian xác minh, số lượng đã khôi phục và các khoảng trống chưa được giải quyết.
Các lần nhập dữ liệu lịch sử không cập nhật các chỉ số đo (gauge) hiện tại. Các
bản ghi chủ đích nằm ngoài thời hạn lưu giữ vẫn có thể nhận diện được trong các
kho lưu trữ nguồn được bảo toàn của chúng; chúng không bị báo cáo là lỗi truyền tải.

Một lần khôi phục sau đó sẽ giữ nguyên bản kiểm toán đầu tiên và liên kết một
bằng chứng đã commit mới với đúng dấu vân tay khoảng trống (gap fingerprint) của
nó. Công cụ chẩn đoán phân biệt giữa phát hiện đã được giải quyết với phần lịch sử
vẫn chưa rõ. Hãy nhóm các stack frame lặp lại thành các báo cáo lỗi trước khi đếm
sự kiện; một stack trace thuần túy hoặc phần đầu chỉ có giờ trong ngày không thể
xác định được ngày từ thời điểm kiểm toán. Các dấu thời gian tuyệt đối lân cận có
thể thiết lập ngữ cảnh, nhưng tự chúng không cung cấp thời điểm chính xác của sự kiện.

## Xem thêm {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — chi tiết phía nguồn phát
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — lưu và chuyển tiếp (store-and-forward) cho các nguồn phát ngoại tuyến
- [`titan-health`](../titan/modules/health.mdx) — khung chỉ báo (indicator framework)
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Kiến trúc](./architecture.md) — vị trí của các pipeline này
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
