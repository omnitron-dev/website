---
sidebar_position: 10
id: "vi/omnitron/observability"
slug: "/vi/docs/omnitron/observability"
title: "Khả năng quan sát"
description: "Cách nhật ký, chỉ số, dấu vết và tín hiệu sức khỏe luân chuyển qua Omnitron."
locale: "vi"
canonicalId: "omnitron/observability"
canonicalSha256: "f2cdccdbfe8b4c4f"
---

# Khả năng quan sát {#observability}

Các ứng dụng được giám sát có thể phát ra nhật ký, chỉ số, dấu vết và tín hiệu sức khỏe thông qua Titan và Omnitron. Những tín hiệu khả dụng phụ thuộc vào các mô-đun của ứng dụng, phần đo đạc tích hợp (instrumentation) và hệ thống lưu trữ được cấu hình. Một daemon đang chạy không đồng nghĩa với việc phần đo đạc đã được tích hợp đầy đủ. Cấu hình cơ bản không yêu cầu triển khai riêng Prometheus, Loki hay Tempo.

Trang này mô tả các đường ống dữ liệu đó từ đầu đến cuối để bạn biết cần điều chỉnh
tham số nào và cần kiểm tra kho lưu trữ nào khi có sự cố xảy ra.

Đã được xác minh đối chiếu với `apps/omnitron/src/{observability,monitoring,services}/`.

## Bốn đường ống dữ liệu {#the-four-pipelines}

| Tín hiệu | Thành phần phụ trách | Lưu trữ | Giao diện truy xuất |
| ------ | ----- | ------- | -------- |
| **Nhật ký (Logs)** | Trình thu thập Titan PM + `LogManager` + `LogCollectorService` | Nhật ký giao nhận SQLite riêng; tệp theo từng ứng dụng; bảng `logs` trong PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Chỉ số (Metrics)** | `MetricsBridge`, bộ lưu trữ Titan và `OmnitronSync` | PostgreSQL trên các controller, lịch sử SQLite và outbox trên các worker | CLI và Console truy vấn `OmnitronMetrics` |
| **Dấu vết (Traces)** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), có bộ đệm ghi | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Sức khỏe (Health)** | `OmnitronHealth` (các probe cho ứng dụng/hạ tầng) + trình giám sát sức khỏe `OmnitronNodes` (toàn cụm) | cửa sổ cuốn (rolling window) trong state-store / lịch sử node | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM cài đặt cơ chế thu thập đầu ra trước khi đạt trạng thái sẵn sàng, bao gồm cả đối với các worker được thay thế bởi một pool. Một trình đọc UTF-8 xử lý từng pipe từ lúc khởi tạo tiến trình (spawn) cho đến EOF. Một quá trình khởi tạo thất bại không đòi hỏi phải có sẵn `WorkerHandle` trước khi đầu ra đi tới bộ lưu trữ. Stdout và stderr từ các thực thể tiến trình khác nhau được gom riêng biệt. Cùng một bản ghi chuẩn hóa sẽ cấp dữ liệu cho tệp, cơ sở dữ liệu và quá trình sao chép (replication).

Các tệp giao nhận cục bộ là `data/application-logs.sqlite` và `data/backend-logs.sqlite` nằm dưới thư mục lưu trữ Omnitron đã cấu hình. Chúng sử dụng SQLite WAL với `synchronous=FULL` và quyền truy cập riêng tư. Các thông điệp đang chờ xử lý và các bản ghi đã hoàn tất vẫn tồn tại qua quá trình thay thế tiến trình. Không áp dụng cơ chế loại bỏ bản ghi cũ nhất trước (oldest-first eviction) đối với các nhật ký chưa được xác nhận. Quá trình khôi phục kiểm tra danh tính lần khởi động máy chủ và thời điểm bắt đầu tiến trình của trình ghi, chứ không chỉ mỗi PID. Nó định kỳ kiểm tra lại các bản ghi chưa hoàn thành, do đó một backend trước đó bị chết sau khi bàn giao sẽ không khiến chúng bị mắc kẹt cho đến lần khởi động lại tiếp theo. Nếu không thể xác minh vòng đời của trình ghi ban đầu, các byte đó vẫn ở trạng thái chờ kèm theo một chẩn đoán rõ ràng; chúng không được chốt hoàn tất trong khi trình ghi vẫn có thể đang tiếp tục lắp ghép. Trên macOS, tất cả các trình đọc tiến trình đều sử dụng UUID phiên khởi động (boot-session UUID) và dấu thời gian khởi tạo được thu thập tường minh theo chuẩn UTC. Các dấu thời gian cũ (legacy) không lưu giữ múi giờ của chúng: việc thay đổi cách hiển thị hoặc danh tính pha trộn giữa legacy/UTC không chứng minh được rằng trình ghi đã thoát. Các byte chưa hoàn tất của nó vẫn ở trạng thái chờ cho đến khi quan sát thấy tiến trình kết thúc tự nhiên hoặc có sự thay đổi đã xác minh về lần khởi động máy chủ. Nếu trình thu thập không thể ghi nhật ký giao nhận của nó, pipe sẽ bị tạm dừng và cùng khung dữ liệu đó sẽ được thử lại. Hãy giám sát dung lượng lưu trữ khả dụng: áp lực ngược (backpressure) cuối cùng có thể làm chặn một ứng dụng nếu nó tiếp tục ghi vào một pipe đã đầy.

Phản hồi từ cơ sở dữ liệu chỉ được xác nhận sau khi giao dịch bao quanh nó đã commit. Việc xác nhận của PostgreSQL yêu cầu `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` và một bảng `logs` có ghi WAL (logged table). SQLite bền vững yêu cầu chế độ WAL với `FULL`/`EXTRA`, hoặc rollback journal trên đĩa với `EXTRA`. Các hàng cục bộ và bảng outbox sao chép của một slave dùng chung một giao dịch. Các lần thử lại giữ nguyên ID gốc; nội dung xung đột dưới một ID đã tồn tại được giữ lại và báo cáo, không bao giờ bị ghi đè.

Các lỗi cơ sở dữ liệu và outbox sử dụng trình định dạng chẩn đoán giới hạn kích thước của Titan, bao gồm cả các lỗi kết nối nền của một `AggregateError` có thông điệp rỗng. Các dạng thông tin xác thực phổ biến đều được che mờ (redacted). Một lần xác nhận thất bại sẽ từ chối lượt xả (drain) hiện tại và giữ lại chính các bản ghi đó để thử lại sau; nó không lặp lại ngay lập tức trong quá trình xác nhận của chủ sở hữu hoặc khi tắt hệ thống. Trạng thái nạp dữ liệu trên CLI và Console sử dụng cùng một dữ liệu đọc và hiển thị riêng biệt các lỗi nạp dữ liệu, nhật ký giao nhận cục bộ và nhật ký giao nhận của chủ sở hữu. Một lỗi rỗng được báo cáo bởi một backend cũ hơn vẫn được coi là một lỗi, kèm theo thông báo rõ ràng rằng chi tiết của nó không khả dụng.

Việc chiếu dữ liệu ra tệp (file projection) có cơ chế xác nhận riêng. Trước khi ghi nối thêm (append), nhật ký giao nhận ghi lại danh tính tệp và vị trí offset ban đầu. Sau một sự cố treo/sập, các byte hoàn chỉnh khớp nhau được chấp nhận một lần; phần ghi nối thêm bị dở dang đã được chứng minh sẽ được phát lại từ vị trí offset đó. Các byte không liên quan hoặc đã bị thay thế sẽ tạo ra một chẩn đoán và được giữ nguyên vẹn. Quá trình xoay vòng (rotation) và nén tệp được tuần tự hóa cùng với các thao tác ghi nối thêm. Chính sách lưu giữ tệp có thể xóa các bản lưu trữ lịch sử đã được xác nhận theo `maxSize`/`maxFiles`; nó không loại bỏ các bản ghi giao nhận đang chờ xử lý.

### Thời gian và thông điệp nhiều dòng {#time-and-multiline-messages}

- Một thông điệp có cấu trúc giữ nguyên dấu thời gian được cung cấp của nó. PostgreSQL lưu trữ đến đơn vị micro giây; dấu thời gian gốc cũng được giữ lại trong siêu dữ liệu thu thập. Cơ chế sắp xếp không bao giờ tự tạo ra phần lẻ của giây. Thứ tự thu thập và các ID ổn định tách biệt với thời gian sự kiện.
- Các thông điệp không có cấu trúc mang thời điểm đọc đầu tiên từ pipe của tiến trình cha. Đó là thời gian thu thập, không phải bằng chứng về thời điểm tiến trình con tạo ra văn bản đó. Phần chi tiết bản ghi xác định thời gian thuộc loại `reported`, `captured`, `inferred` hoặc loại cũ `observed`.
- Các dòng JSON định nghĩa ranh giới tường minh. Các dòng tiếp nối thụt lề và stderr không cấu trúc liên tiếp được lắp ghép theo từng tiến trình/luồng cho đến ranh giới có cấu trúc tiếp theo hoặc 100 ms thời gian nhàn rỗi. Đầu ra văn bản thuần túy tùy ý không có giao thức ranh giới thông điệp phổ quát; hãy sử dụng JSON có cấu trúc phân tách bằng dấu xuống dòng để có ranh giới chính xác do ứng dụng định nghĩa.
- Một bản ghi nhiều dòng đang chờ xử lý được ghi vào nhật ký giao nhận trước khi được coi là đã chấp nhận. Một tiến trình chủ sở hữu bị gián đoạn sẽ để lại các byte đó ở trạng thái có thể khôi phục được. Các dòng vật lý vượt quá 256 KiB sử dụng các phân mảnh được liên kết; các bản ghi nhiều dòng quá khổ giữ lại một tham chiếu tiếp nối. Ranh giới phân mảnh là siêu dữ liệu tường minh, không phải văn bản bị loại bỏ.
- Các tiêu đề định dạng đẹp (pretty headers) chỉ có giờ trong ngày yêu cầu phải suy luận ngày. Đầu ra lịch sử không ghi ngày vẫn không chắc chắn; triển khai này không tự ý bịa ngược dấu thời gian cho các tệp cũ.

### Tệp tin và lỗi khởi động {#files-and-startup-failures}

Các ứng dụng độc lập ghi ra `logs/{app}/app.log`; các ứng dụng thuộc dự án ghi ra `projects/{project}/{stack}/logs/{app}/app.log`. Các bản ghi lỗi (error) và nghiêm trọng (fatal) cũng được ghi vào `error.log`. Các tệp JSON bao gồm siêu dữ liệu thu thập `_omnitron`. Daemon ghi ra `logs/omnitron.log`. Các giá trị mặc định vẫn là `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; phần ghi đè cho từng ứng dụng sử dụng `observability.logging`.

Các bộ bảo vệ đầu vào gốc (native entry guards) bao phủ quá trình import và khởi tạo trước khi Titan sẵn sàng. Chúng đồng bộ báo cáo một lỗi có cấu trúc kèm thời gian UTC, ID, thành phần và stack ra stderr, đồng thời bảo lưu một tệp nguồn riêng tư trong `$OMNITRON_HOME/data/startup-failures`. Backend hoạt động tiếp theo sẽ nhập các tệp đó thông qua nhật ký giao nhận bền vững của nó với một điểm kiểm tra nhập (import checkpoint) nguyên tử. Việc khởi động lặp lại không làm trùng lặp hàng dữ liệu. Hãy giữ lại các tệp nguồn này làm bằng chứng; một lỗi lưu trữ vẫn có thể khiến stderr trở thành đích đến khả dụng cuối cùng.

Phần xem đuôi trong bộ nhớ (in-memory tail) là một chế độ xem tiện lợi bị giới hạn. Lịch sử cơ sở dữ liệu, dữ liệu chờ giao nhận bền vững và các tệp đã xoay vòng có thời gian lưu giữ và tính khả dụng riêng biệt; một cửa sổ trực tiếp đã đầy không phải là bằng chứng cho thấy không còn bản ghi nào khác tồn tại.

Quá trình chiếu dữ liệu ra tệp trong `LogManager.dispose()` có ngân sách thời gian mặc định là năm giây,
có thể cấu hình thông qua `LogManagerConfig.shutdownProjectionTimeoutMs`. Một bản ghi đang được xử lý dở
sẽ hoàn tất trước khi nhật ký giao nhận đóng lại; bản ghi tiếp theo sẽ bị hoãn lại khi hết
ngân sách thời gian. Điều này giới hạn việc xả hàng tồn đọng, chứ không giới hạn một lời gọi I/O hệ điều hành
bị treo. Các bản ghi bị hoãn và ý định ghi nối thêm vẫn nằm trong SQLite và phát lại sau lần
khởi động tiếp theo với cùng ID và vị trí offset. Các lời gọi hủy bỏ đồng thời (concurrent disposal callers) cùng chờ đợi
một kết quả hoàn tất duy nhất. Điều này ngăn một lượng tồn đọng lớn ở tệp dẫn xuất
giữ biên nhận tắt tiến trình chủ sở hữu vô thời hạn; nó không loại bỏ hay xác nhận các bản ghi chưa được ghi.
Một lời gọi `flush()` tường minh bên ngoài quá trình hủy bỏ vẫn chờ đợi việc chiếu dữ liệu ra tệp hoàn tất.

### Nhật ký của owner và supervisor {#owner-and-supervisor-journals}

Execution owner thường trú vẫn sở hữu các worker pool ngay cả khi backend được thay thế. Luồng stdout có cấu trúc của nó bao gồm các lý do thay thế worker (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) và các lần thoát tiến trình. Nếu chỉ giữ lại stderr thì sẽ làm mất các sự kiện này, bao gồm cả các lỗi do JSON logger phát ra.

Các job launchd được tạo ra đều giữ lại cả stdout lẫn stderr. Ở chế độ thường trú, owner ghi vào `$OMNITRON_HOME/execution/owner-service.log` và backend guardian ghi vào `$OMNITRON_HOME/execution/supervisor.log` (bên dưới thư mục thực thi đã cấu hình nếu được ghi đè). Việc kết xuất unit theo chương trình có thể thiết lập một `stdoutLog` riêng biệt; nếu không, cả hai luồng sẽ dùng chung `stderrLog`. Các đường dẫn bị loại bỏ, đường dẫn tương đối và đường dẫn chứa ký tự điều khiển đều bị từ chối. Các systemd unit được tạo ra sẽ định tuyến tường minh cả hai luồng vào journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Các supervisor journal gốc này tách biệt với kho lưu trữ nhật ký ứng dụng và chính sách lưu giữ của nó. Hãy áp dụng chính sách lưu giữ journal của máy chủ hoặc xoay vòng tệp cho chúng. Việc chỉnh sửa một unit đã cài đặt sẽ không kết nối lại các bộ mô tả tệp của một tiến trình đang chạy. Hãy rà soát định nghĩa cũ và mới, giữ nguyên cấu hình runtime và cấu hình riêng tư ban đầu, đồng thời lên lịch khởi động lại owner có kiểm soát; thao tác này sẽ khởi động lại các ứng dụng của owner. Một lần bàn giao chỉ dành cho backend sẽ giữ nguyên cơ chế ghi nhật ký của owner. Các bản ghi đã bị loại bỏ bởi unit cũ hơn không thể được khôi phục lại.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc & trả về các mục (lưu ý: bộ lọc toàn văn là `search`, không phải `grep`; phân trang bằng `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Trả về `tail` mục gần nhất (mặc định 100) theo thứ tự thời gian — thực hiện poll để theo dõi gần như theo thời gian thực |
| `getLogStats()` | Số lượng đã lưu trữ chính xác và phạm vi kho lưu trữ; đây là truy vấn phân tích, không phải kiểm tra trạng thái kiểu polling |
| `getIngestionStats()` | Khả năng thu thập, số bản ghi/byte đang chờ bền vững, lỗi từ owner, lần commit DB được xác nhận gần nhất và lỗi ghi gần nhất; chi phí thấp khi poll |

`streamLogs` là một lời gọi lấy "các mục gần đây" thân thiện với cơ chế poll hơn là một đăng ký đẩy dữ liệu (push subscription). `since` bao gồm cả mốc thời gian biên của nó; hãy khử trùng lặp theo ID hàng. Phản hồi bị giới hạn bởi `tail`, vì vậy hãy sử dụng `queryLogs` để kiểm tra toàn bộ các khoảng thời gian lịch sử hoặc các đợt tăng đột biến lớn hơn phần đuôi trực tiếp (live tail).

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

Mục **Logs** trên Console và `omnitron logs --status` sử dụng cùng một dữ liệu đọc từ `OmnitronLogs.getIngestionStats()`. Các tệp stdout/stderr khởi chạy cục bộ cũng có thể được đọc thông qua `OmnitronLogs.readLocalLaunchLogs(...)`. Trạng thái này mô tả backend đang kết nối; việc chọn một node từ xa trong bảng nhật ký không biến bộ đếm thu thập cục bộ thành bằng chứng từ xa. Hãy kiểm tra thông tin chẩn đoán nhân bản node (node replication diagnostics) cho đường dẫn truyền tải từ xa.

`lastCommitAt` là một lần commit cơ sở dữ liệu thành công, không phải dấu thời gian của sự kiện mới nhất. `journal.pending` bao gồm các bản ghi đang chờ truyền tải, và `journal.assembling` xác định các thông điệp vẫn đang được ghép nối. `ownerPending` là lượng tồn đọng quan sát được của owner. `lastError`, `ownerError` và các lỗi journal giải thích nguyên nhân thất bại; giá trị bằng 0 ở một backend không khả dụng hoặc cũ hơn không bao giờ được dùng thay thế cho bằng chứng. Các bộ đếm mô tả vòng đời của bộ thu thập này, chứ không phải bằng chứng rằng dữ liệu lịch sử chưa bao giờ bị mất.

`capture: legacy-owner` mang nghĩa tường minh rằng owner đang chạy thiếu giao thức bền vững. Một bản cập nhật chỉ dành cho backend không thể sửa chữa tình trạng cắt ngắn cũ, lượng sự kiện tồn đọng dễ mất hoặc việc thiếu dấu thời gian pipe của nó. Việc cập nhật owner đòi hỏi một lần khởi động lại ứng dụng đã được phê duyệt. Không sử dụng một backend cũ cùng với một owner mới như một bản rollback âm thầm: hãy khôi phục cặp owner/backend tương khớp, đồng thời giữ nguyên toàn bộ các journal.

Trước khi thay thế một owner cũ, hãy lưu lại chính xác cặp phiên bản phát hành owner/backend, cấu hình giám sát, danh mục ứng dụng, cấu hình khởi động lại và các bản sao lưu SQLite trực tuyến. Chuẩn bị phiên bản ứng viên và bản rollback với cùng một bao đóng phụ thuộc. Trước khi dừng các ứng dụng, hãy đọc các khai báo bootstrap của chúng trong các tiến trình cô lập bằng phiên bản ứng viên, tệp thực thi Node thực tế cùng các đối số preload của máy chủ, và thư mục làm việc của daemon. Chỉ kiểm tra import gói thôi là không đủ để kiểm thử việc nạp tiến trình con. Các preload của framework phải được phân giải từ runtime đã cài đặt ngay cả khi daemon thay đổi thư mục làm việc của nó; hãy giữ nguyên thư mục mà các định nghĩa ứng dụng nhìn thấy.
Rút tải (drain) các ứng dụng một cách nhẹ nhàng, dừng cả hai supervisor, thay thế owner và backend như một cặp đã được rà soát, sau đó khôi phục danh mục đã lưu và trạng thái theo dõi. Việc khởi động lại owner không thể chuyển giao các pipe và worker thread hiện có; nó cần một khoảng thời gian bảo trì ứng dụng có kiểm soát ngay cả khi các lần bàn giao backend thông thường diễn ra liền mạch.

Chỉ chấp nhận quá trình chuyển đổi sau khi CLI và Console báo cáo khả năng thu thập bền vững, cơ sở dữ liệu đã có một lần commit được xác nhận, không còn lỗi owner/journal và các bản ghi đang chờ đã được xác nhận. Hãy xác minh tình trạng hoạt động của ứng dụng, tiến độ RPC/nhân bản và các định danh thử nghiệm bất biến như những bước kiểm tra riêng biệt. Chỉ riêng một tiến trình đang chạy là chưa đủ. Việc rollback sẽ khôi phục cặp phiên bản phát hành và cấu hình giám sát đã lưu, giữ lại toàn bộ dữ liệu hiện tại và các journal truyền tải; không khôi phục một ảnh chụp (snapshot) cơ sở dữ liệu cũ đè lên các lượt ghi mới hơn. Các bản ghi lịch sử không có bằng chứng thu thập gốc vẫn giữ nguyên giới hạn đó sau khi nâng cấp; dấu thời gian gốc của chúng không thể được tái tạo bằng cách gắn nhãn lại.


Các hàng nhật ký thu gọn hiển thị thời gian sự kiện; siêu dữ liệu mở rộng bao gồm ID thu thập (capture ID), tiến trình, luồng, số thứ tự, dấu thời gian đầy đủ và cơ sở thời gian. Định dạng JSON của CLI cũng bao gồm cùng siêu dữ liệu đó. `LogEntryDto.timestamp` vẫn giữ đơn vị mili-giây epoch để đảm bảo tính tương thích; hãy sử dụng siêu dữ liệu để kiểm tra độ chính xác phần thập phân gốc.

## Chỉ số (Metrics) {#metrics}

### Luồng xử lý {#flow}

Daemon thu thập các quan sát về tiến trình thông qua Titan. Các mẫu của worker được ghi vào lịch sử cục bộ và outbox nhân bản trong cùng một transaction SQLite. Controller kéo các mục đang chờ xử lý và ghi lịch sử thu được vào PostgreSQL. CLI và Console đọc cùng một dữ liệu chẩn đoán lưu trữ. Xem [luồng dữ liệu chỉ số](./architecture.md#data-flow--metrics-aggregation).

### Lưu trữ bền vững và xác nhận chỉ số {#metric-persistence-and-confirmation}

Lịch sử chỉ số của daemon sử dụng các SQL adapter của Titan: PostgreSQL trên các master và SQLite trên các slave daemon đã cập nhật. Các truy vấn lịch sử của Console, chẩn đoán CLI và chỉ báo trạng thái `metrics-storage` đều trỏ đến cùng kho lưu trữ đó. Không có bảng chỉ số chỉ-ghi thứ hai nào được duy trì.

- Một lệnh thu thập cục bộ sẽ đưa phép đo vào hàng đợi. `flush()` xác nhận rằng bộ lưu trữ được chọn đã hoàn tất các thao tác ghi đang xếp hàng; `recordDurable()` trả về biên nhận commit bền vững hoặc từ chối (reject).
- Một slave commit từng chỉ số và mục outbox nhân bản tương ứng một cách nguyên tử (atomic). Hàng đợi đang chờ của nó vẫn tồn tại qua quá trình thay thế daemon và kết nối lại cơ sở dữ liệu.
- Một master commit chỉ số đã nhận và kết quả `sync_ingested` một cách nguyên tử. Phản hồi bị thiếu sẽ giữ nguyên mục nguồn ở trạng thái chờ xử lý; việc phát lại (replay) sẽ trả về kết quả hiện có mà không ghi chỉ số hai lần.
- Dấu thời gian mẫu gốc và nhãn nút nguồn được giữ nguyên qua quá trình truyền tải. Mỗi chu kỳ thăm dò chạy một bộ lấy mẫu tiến trình duy nhất (ngăn chặn các bộ lấy mẫu chạy đồng thời bị trùng lặp), và registry Prometheus trực tiếp (live) công bố chính xác các mẫu đã được commit bởi quá trình nhân bản thay vì các giá trị tạm chưa được xác nhận; nó không phải là cơ sở dữ liệu lịch sử. Khi việc lưu giữ trên PostgreSQL bị trì hoãn do ghi chậm, tác vụ dọn dẹp quá hạn sẽ thăm dò các khoảng thời gian rảnh của trình ghi cục bộ/hàng đợi tồn đọng giữa các lần commit của bản sao trước khi thử lại.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Lệnh đầu tiên bao gồm `storage.status` và cùng phần tóm tắt/chi tiết hiển thị trên trang Metrics của Console. Cả CLI và Console đều diễn giải `MetricsStorageStatus` thông qua `metricsStorageReading(status, now?)` từ `@omnitron-dev/omnitron/metrics-storage-reading`, trả về `{ severity, summary, detail }`. Hàm này phân biệt giữa bộ lưu trữ bền vững (persistent), khả biến (volatile) và không xác định (unknown), số mẫu/byte đang xếp hàng, số lần ghi đã hoàn tất, lỗi, lỗi lưu giữ (bao gồm các lượt vacuum/WAL/ngân sách thời gian PostgreSQL bị trì hoãn), việc lấy mẫu lưu trữ có chủ đích (`sampledOut` nối thêm `"<N> periodic readings kept live only by archive policy"` vào `detail` mà không tạo cảnh báo trong `issues`) và các mất mát đã biết (`droppedSamples`). Các bộ đếm thu thập/ghi mô tả thực thể MetricsService hiện tại, bao gồm cả các lần thử lại đã được xác nhận. Lịch sử đã nhập và các commit nhân bản gửi đến có bằng chứng riêng; các bộ đếm biên nhận nhân bản giữ lại epoch theo dõi của chúng trên đĩa. Một cuộc gọi RPC thành công hoặc một hàng đợi trống không được dùng thay thế cho xác nhận từ cơ sở dữ liệu.

#### Bảo vệ mức dự trữ máy chủ ảo và nhịp lưu trữ thích ứng {#virtual-host-reserve-protection}

Trên một master daemon được quản lý có cấu hình `storageRoots` ảo (xem [Gốc lưu trữ và đặt chỗ theo lô](./infrastructure.md#storage-roots-and-batch-reservations)), DI container kết nối `ControllerMetricsStorage` thay vì `PostgresMetricsStorage` thông thường:

- **Bảo vệ mức dự trữ máy chủ trước khi ghi**: trước khi mở transaction ghi chỉ số hoặc biên nhận trên PostgreSQL, controller kiểm tra lại cả hai gốc lưu trữ `vm` và `backing` (yêu cầu digest chính sách không đổi và các quan sát mới `< 30_000 ms`), trừ đi phần dung lượng đặt chỗ theo lô chưa giải quyết (`reservedHostBytes`), và yêu cầu khoảng trống còn lại trên cả hai phân vùng phải lớn hơn **`1/16` mức dự trữ của mỗi phân vùng**. Nếu một trong hai phân vùng giảm xuống dưới ngưỡng đó hoặc số liệu đọc bị thiếu hay hết hạn, thao tác ghi sẽ bị trì hoãn mà không mở transaction PostgreSQL; các lần flush theo ngưỡng tự động sẽ lùi về `flushInterval` đã lên lịch trong khi các đợt quét lưu giữ (`cleanup`) vẫn tiếp tục chạy. Tràn bộ đệm sẽ làm tăng `droppedSamples`.
- **Nhịp lưu trữ thích ứng với độ trễ chuyển trạng thái (hysteresis)**: khởi đầu thận trọng ở chế độ áp lực (nhịp lưu trữ `60_000 ms` cho các gauge lặp lại của daemon, ứng dụng, trạng thái và thu thập Prometheus), chuyển sang tần suất đầy đủ (`0 ms` cho các gauge daemon/ứng dụng/trạng thái, `5_000 ms` cho các gauge thu thập Prometheus) khi khoảng trống tối thiểu trên `vm` và `backing` đạt **`3×` mức dự trữ**, và quay lại chế độ áp lực khi xuống dưới **`2×` mức dự trữ**.
- **Các tín hiệu luôn được lưu trữ và độ tươi dữ liệu trực tiếp**: các thay đổi trạng thái (`app_status`, `app_restarts`, `app_instances`, bộ đếm yêu cầu/lỗi), đặt lại thời gian hoạt động (uptime), các mẫu có caller ID, `recordTyped` và `recordDurable` luôn bỏ qua bước lấy mẫu giảm bớt. Các quan sát định kỳ bị bỏ qua sẽ làm tăng `sampledOut` (không bao giờ tăng `droppedSamples`) trong khi vẫn làm mới bộ nhớ đệm trực tiếp trong RAM (giới hạn ở `10_000` mục, được xóa khi `evictApp`) để `getLatest()` và `getSnapshot()` luôn cập nhật ngay cả khi bộ đệm ghi bị đầy.

Migration `015_persistent_metrics` tạo bảng `metrics_samples` của Titan và các chỉ mục thông qua vòng đời migration dựa trên Kysera hiện có của Omnitron. Đối với một backend thường trú, hãy chuẩn bị/áp dụng chuyển đổi schema bổ sung đã được rà soát trước khi bàn giao; giữ lại chính xác runtime khôi phục (rollback) và biên nhận của nó. Không chạy down migration để khôi phục backend. Các bản cập nhật slave sử dụng trình khởi tạo schema SQLite cục bộ. Các ứng dụng không cần phụ thuộc trực tiếp vào Kysera.

Các biên nhận cũ chưa được xác minh được giữ lại làm bằng chứng lịch sử. Việc nâng cấp không thể chứng nhận cho chúng. `omnitron --json node reconcile <node>` so sánh các payload chỉ số được giữ lại với cơ sở dữ liệu; `--restore` sửa chữa tường minh các mẫu bị thiếu và ghi lại các bằng chứng commit mới. Các xác nhận ban đầu vẫn không thay đổi. Console và CLI hiển thị quá trình xác minh/khôi phục sau đó một cách tách biệt; xem [giới hạn đối soát và khôi phục](./cluster.md#reconcile-historical-metric-receipts). Bản cập nhật master cải thiện khả năng xác nhận cho các lần gửi mới ngay lập tức; bộ tạo dữ liệu thăm dò nguồn chỉ chuyển sang outbox nguyên tử sau khi backend của nó được cập nhật.

Các bộ đệm thu thập thông thường có giới hạn dung lượng và mang tính khả biến trước khi commit. Mặc định là 50.000 mẫu / 16 MiB; tình trạng tràn được báo cáo rõ ràng, không bao giờ được xác nhận là đã lưu trữ bền vững. Lịch sử biểu đồ sử dụng `monitoring.metrics.historyMaxAge` (mặc định `7d`), được truyền cho chính sách lưu giữ của Titan. Ví dụ, `historyMaxAge: '24h'` sẽ giữ lại dữ liệu trong một ngày. Trường số cũ `monitoring.metrics.retention` không kiểm soát lịch sử SQL. Việc cắt tỉa lịch sử biểu đồ và cắt tỉa các mục nhân bản đã gửi là các thao tác riêng biệt. Xem [hợp đồng chỉ số Titan](../titan/modules/metrics.mdx) để biết các lệnh gọi bền vững, thiết lập cơ sở dữ liệu, ngân sách truy vấn và các storage adapter tùy chọn.

### Phía tạo dữ liệu — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` là cầu nối bên trong daemon đảm nhận việc:

- Lưu giữ `MetricsService` được chia sẻ bởi các dịch vụ của daemon.
- Đẩy các chỉ số nội bộ của daemon (số lần gọi RPC, sự kiện giám sát ứng dụng, kết quả bộ đối soát hạ tầng) vào bộ lưu trữ theo cùng nhịp với các chỉ số phía ứng dụng.
- Tạo các chuỗi `omnitron_*` ở cấp daemon song song với các chuỗi theo từng ứng dụng, công bố các gauge thu thập Prometheus theo từng ứng dụng trong một lệnh gọi `recordBatch()` có gắn dấu thời gian bên trong `refreshAppGauges()` để các gauge trực tiếp luôn mới trong khi thao tác ghi lưu trữ vẫn nằm trong giới hạn của chính sách lưu trữ.

### Chỉ số ứng dụng và nhân bản trên worker {#application-metrics-and-worker-replication}

Import `TitanMetricsModule` cho các công cụ đo đạc chuyên biệt của ứng dụng. Một registry ứng dụng trong bộ nhớ sẽ lưu giữ các mẫu trong tiến trình đó. Hãy cấu hình một storage adapter bền vững khi ứng dụng cần lưu giữ lịch sử riêng. Tài liệu [hướng dẫn chỉ số Titan](../titan/modules/metrics.mdx) trình bày chi tiết về việc ghi nhận, truy vấn và đẩy (flush) các mẫu.

Daemon lấy mẫu các tiến trình mà nó giám sát. Một worker ghi các mẫu và các mục nhân bản trong một transaction SQLite duy nhất. Controller kéo các mục qua mạng mesh đã xác thực, commit bằng chứng gửi hàng và báo xác nhận lại cho nguồn. Sử dụng `omnitron --json metrics` và công cụ chẩn đoán nút để kiểm tra tính bền vững và hàng đợi nhân bản tồn đọng. Các nguồn cũ hơn có thể có phạm vi bằng chứng khác nhau.

### Phía đọc dữ liệu — `OmnitronMetrics` (từ `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon đăng ký facade `OmnitronMetricsRpcService` được bảo vệ theo vai trò phía trên dịch vụ chỉ số của Titan. Ứng dụng web và CLI sử dụng chung các hợp đồng này.

Xem [tài liệu titan-metrics](../titan/modules/metrics.mdx) để biết đầy đủ API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` và các thao tác bảo trì bị hạn chế.

### Điểm cuối thu thập Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` chạy một máy chủ HTTP độc lập nhỏ *song song* với bề mặt RPC, để một hệ thống Prometheus hiện có có thể thu thập trực tiếp từ daemon:

- `GET /metrics` → trình bày Prometheus dạng text/plain (`metrics.getPrometheusText()`, sau khi làm mới các gauge theo từng ứng dụng trong một lô duy nhất). Dưới `ControllerMetricsStorage`, các lượt thu thập `/metrics` đồng thời giữ cho dữ liệu trình bày trực tiếp luôn mới trong khi giới hạn tần suất lưu trữ bền vững của các gauge `omnitron_app_*` ở mức tối đa một lần mỗi `5 s` khi có đủ khoảng trống hoặc `60 s` khi chịu áp lực đĩa (ghi nhận ngay lập tức các chuyển đổi trạng thái, thay đổi khởi động lại và đặt lại thời gian hoạt động). Các chuỗi exporter đó cũng bị loại trừ khỏi `acceptsSnapshotMetric`, do đó việc thu thập `/metrics` không thể giả mạo hoặc làm mới trạng thái còn sống của tiến trình trong `getLatest()` / `getSnapshot()`.
- `GET /healthz` (và `/health`) → `ok` cho các phép kiểm tra trạng thái sống (liveness probe).
- Bất kỳ đường dẫn nào khác → 404; phương thức khác GET → 405.

Cổng mặc định là `httpPort + 3` (≈ `9803`); nó lắng nghe trên **`127.0.0.1` theo mặc định** để các bộ đếm tổng hợp không bị lộ ra toàn mạng. Để thu thập từ xa, hãy gắn kết với `0.0.0.0` **và** thiết lập bearer token (`authToken`) — khi đó `/metrics` yêu cầu `Authorization: Bearer <token>` (so sánh theo thời gian hằng số); `/healthz` vẫn công khai. Việc gắn kết địa chỉ không phải loopback mà không có token sẽ ghi ra một cảnh báo lớn.

Vì vậy, nguyên tắc nền tảng "không cần triển khai Prometheus riêng" vẫn giữ nguyên — nhưng nếu bạn *có* chạy Prometheus, đây là điểm cuối để trỏ tới thay vì đi qua đường đọc RPC.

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

Đây là ảnh chụp nhanh chuẩn mực cho câu hỏi "mọi tiến trình đang dùng bao nhiêu tài nguyên" — được sử dụng bởi các ô tổng quan của bảng điều khiển.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` đo kích thước các quan hệ (`metrics_samples`, `logs`, `sync_ingested`) cũng như kích thước từng chỉ mục và số lượt quét của `metrics_samples` trước khi tính toán `databaseBytes` cho toàn bộ cơ sở dữ liệu, nhờ đó thời gian chờ (timeout) ở cấp toàn cơ sở dữ liệu không bao giờ làm mất các phép đo theo từng bảng hoặc từng chỉ mục.

Đối với các truy vấn chuỗi thời gian (`OmnitronMetrics.querySeries`), hãy sử dụng ứng dụng web — `OmnitronMetrics` là dịch vụ lưu trú trên daemon, vì vậy không thể truy cập thông qua `omnitron exec` (lệnh này nhắm đến các dịch vụ chạy bên trong một ứng dụng được quản lý).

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

### `OmnitronTraces` RPC {#omnitrontraces-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `ingestSpan(span)` | Đẩy một span |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Lấy một trace (toàn bộ các span của nó) |
| `queryTraces(filter)` | Lọc theo service / op / thời lượng / tags / thời gian |
| `getServiceMap()` | Đồ thị gọi dịch vụ `service_a → service_b` được suy xuất |

Bộ lưu trữ **dựa trên Postgres**, không phải bộ đệm vòng trong bộ nhớ: `TraceCollectorService` đệm ghi các span (đẩy vào `OmnitronDatabase` bất cứ khi nào bộ đệm đạt 500 span hoặc mỗi 5 giây), và `getTrace` / `queryTraces` / `getServiceMap` chạy các truy vấn SQL trên bảng đó.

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

Không có lệnh `omnitron traces` chuyên biệt. `OmnitronTraces` là dịch vụ RPC lưu trú trên daemon, còn `omnitron exec` chỉ tiếp cận các dịch vụ *bên trong một ứng dụng được quản lý* (nó định tuyến theo tên ứng dụng) — do đó API dấu vết được sử dụng bởi trang `/traces` của ứng dụng web thay vì từ CLI.

## Sự cố vận hành {#operational-failures}

[Hướng dẫn chẩn đoán](./diagnostics.md) mô tả cách ghi nhận sự cố, trạng thái
khôi phục trong CLI và Console, cũng như tùy chọn gửi thông báo qua Titan.
Chỉ báo thời gian chạy báo cáo các sự cố daemon chưa được giải quyết một cách
độc lập với tình trạng của tiến trình ứng dụng và hạ tầng.

### Ngữ pháp và xác thực quy tắc cảnh báo — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Bộ đánh giá của daemon, biểu mẫu quy tắc trên Console và `omnitron doctor` dùng
chung một module không có dependency ngoài là `@omnitron-dev/omnitron/alerts`,
nhờ vậy các quy tắc mà bộ đánh giá không thể phân tích cú pháp sẽ bị từ chối
trước khi tạo thay vì âm thầm giữ trạng thái xanh.

Năm dạng biểu thức được chấp nhận (`ALERT_EXPRESSION_FORMS`, được tóm tắt trong
`ALERT_EXPRESSION_HELP`) bao gồm:

| Dạng biểu thức | Loại quy tắc (`alertRuleTypeOf`) | Ý nghĩa |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (hoặc `==`) | `'health'` | Kiểm tra trạng thái tiến trình ứng dụng |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Ngưỡng CPU hoặc bộ nhớ (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (hoặc `==`) | `'health'` | Kiểm tra tình trạng sức khỏe của container hạ tầng |
| `host.disk.free <op> <bytes>` | `'metric'` | Dung lượng byte còn trống của hệ thống tệp trên máy chủ (`>`, `<`, `>=`, `<=`) |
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

Truyền `partial = true` vào `readAlertRuleFields(input, true)` khi xác thực bản
cập nhật vá (`OmnitronAlerts.updateRule`) để các trường bị bỏ qua vẫn giữ nguyên
trạng thái không có mặt. `@omnitron-dev/omnitron/alerts` cũng export
`ALERT_QUERY_LIMIT`, giới hạn dùng chung cho các truy vấn danh sách cảnh báo trên
cả daemon và Console. Thao tác cập nhật và xóa quy tắc chấp nhận tham số tùy chọn
`expectedRevision` (`AlertRuleTarget`) để ngăn ngừa chỉnh sửa đồng thời, trong khi
`getActiveAlerts({ inboxFor })` và `markNotificationsRead({ inboxFor, ids })` đồng
bộ hóa biên nhận đã đọc riêng tư.

### Kết quả dòng kiểm toán — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` và chế độ xem Audit trên Console dùng chung
`@omnitron-dev/omnitron/audit-outcome` để phân loại cách một hành động được kiểm
toán kết thúc mà không cần dependency của Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` đọc `details.outcome` (`'ok' | 'partial' | 'failed'`) hoặc quay về
`'failed'` khi `action` kết thúc bằng `.failed` (trả về `null` khi cả hai đều
không được ghi lại). `outcomeReason` trích xuất `details.notUp` cho các dòng
`'partial'` và `details.error` / `details.message` cho các dòng `'failed'` cùng
với khóa nguồn để bên gọi không lặp lại nó trong các trường chi tiết còn lại.

### Xác minh gửi cảnh báo từ một nút {#alert-drill}

Controller có thể hiển thị một sự cố nghiêm trọng từ một worker từ xa hay
không? Quản trị viên có thể gửi một sự cố được đánh dấu **TEST** qua mạng lưới
mesh đã đăng ký. Thao tác này ghi một sự kiện thực vào lịch sử Alerts. Hãy chọn
một nút từ xa đã đăng ký và sử dụng đầy đủ ID của nó.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Quan sát | Điều được xác nhận |
| --- | --- |
| Một ticket và event ID được cấp | Worker đã đưa bài kiểm tra vào hàng đợi. Việc gửi vẫn đang chờ xử lý. |
| Bằng chứng đã xác nhận | Controller đã xác minh các biên nhận được lưu giữ cho sự kiện đó. |
| Một mục lịch sử đã giải quyết khớp | Bài kiểm tra xuất hiện trong mục Alerts gần đây của controller cho nút đó, kèm thời điểm kích hoạt và thời điểm giải quyết ban đầu. |

CLI kiểm tra cả ba giai đoạn. Nếu quá thời gian chờ, hãy giữ lại ticket trả về
cùng mọi bằng chứng. Kiểm tra ticket đó bằng `OmnitronNodes.inspectAlertDrill`
trước khi chạy một bài diễn tập khác. Một lệnh mới sẽ tạo ra một sự cố khác.
Kết quả này chỉ bao gồm lịch sử Alerts của controller. Hãy kiểm tra riêng các
kênh thông báo bên ngoài.

Chỉ thêm `--reconnect` trong khung thời gian bảo trì khi các daemon đang nhàn
rỗi. Tùy chọn này sẽ kết nối lại liên kết quản lý của nút được chọn trước khi
gửi.

## Tình trạng sức khỏe {#health}

Có hai cấp độ: **sức khỏe ứng dụng/hạ tầng** (thăm dò theo yêu cầu qua
`OmnitronHealth`) và **sức khỏe nút** (tính sẵn sàng giữa các máy). Phía trên
chúng là các **chỉ báo titan-health** tổng hợp trạng thái trực tiếp cho bản
tóm tắt `/health` của chính daemon.

### `OmnitronHealth` — thăm dò chủ động {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
được cung cấp dưới tên `OmnitronHealth`) kết hợp sức khỏe ứng dụng từ
orchestrator với các phép thăm dò HTTP/TCP chủ động. CLI, Console và các công cụ
agent đều đọc dịch vụ dùng chung này:

- **Sức khỏe ứng dụng** — các kiểm tra miền nghiệp vụ do worker được giám sát
  trả về. Một kiểm tra thất bại hoặc RPC thất bại vẫn hiển thị ngay cả khi tiến
  trình đang trực tuyến.
- **Độ sẵn sàng đã khai báo** — các phép đo độ sẵn sàng đã cấu hình sẽ thay thế
  endpoint HTTP mặc định khi được ứng dụng cung cấp.
- **HTTP** — gửi GET `/health` tới cổng đã công bố của ứng dụng; kỳ vọng HTTP
  200.
- **TCP** — kết nối tới các cổng đã công bố của các dịch vụ hạ tầng được khai
  báo.
- **Trạng thái sống của tiến trình** — được báo cáo riêng; không ghi đè các
  kiểm tra thất bại.

Các health hook nên trả về `{ status, checks: [{ name, status, message }] }`.
Các trường `details` tùy chỉnh không thuộc hợp đồng này: hãy đặt lý do có thể
hành động vào trường `message` của kiểm tra. Một hook chỉ trả về kết luận
degraded hoặc unhealthy vẫn khiến báo cáo tổng hợp thất bại.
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
titan-health (tên `'apps'`) — **không phải** bộ thăm dò mạng. Nó đọc
`orchestrator.list()` và xếp loại theo *trạng thái tiến trình*: `healthy` khi
mọi ứng dụng được quản lý đều trực tuyến, `degraded` khi một số bị sập/lỗi,
`unhealthy` khi một ứng dụng `critical` ngừng hoạt động. Nó cung cấp dữ liệu cho
bản tóm tắt `/health` tổng hợp của daemon, không phải luồng thăm dò HTTP/TCP
theo từng ứng dụng ở trên.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` là thành phần tương
ứng cho hạ tầng (tên `'docker'`). Được nối với ngữ cảnh sức khỏe hạ tầng của
trình quản lý dự án, phương thức `check()` của nó chủ động truy vấn Docker qua
`listManagedContainers({ orThrow: true, consoleEvidence: true })`, báo thất bại
`unhealthy` nếu Docker không phản hồi, và đánh giá các container được quản lý
dựa trên ý định stack cục bộ (bắt buộc, chủ động không hoạt động, đã ngừng sử
dụng hoặc chưa phân giải — xem [Trạng thái container và ý định stack](./diagnostics.md#container-state-and-stack-intent)).

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `checkApp({appName, port?})` | Thăm dò một ứng dụng theo yêu cầu |
| `checkApps()` | Thăm dò mọi ứng dụng |
| `checkInfrastructure()` | Thăm dò mọi container hạ tầng |
| `checkAll()` | Báo cáo sức khỏe toàn nền tảng |

### Tình trạng sức khỏe `OmnitronNodes` (liên máy) {#omnitronnodes-health-cross-machine}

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

Lịch sử của từng nút được lưu trong 90 ngày và hiển thị dưới dạng **thanh thời
gian hoạt động** màu xanh lá/vàng/đỏ trong ứng dụng web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Tổng hợp lại — những gì daemon lưu trữ {#putting-it-together--what-the-daemon-stores}

Thư mục lưu trữ mặc định là `~/.omnitron/`; `OMNITRON_HOME` và các thiết lập
lưu trữ tường minh có thể chuyển vị trí thư mục này. Các tệp tiêu biểu được
hiển thị bên dưới. Tên ứng dụng và tên tệp lưu trữ xoay vòng phụ thuộc vào stack
đã đăng ký và thiết lập lưu giữ.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Sổ đăng ký cục bộ, kho bí mật được mã hóa (`state_kv`), ý định và trạng thái thực thi
  - `application-logs.sqlite` — Nhật ký đầu ra ứng dụng bền vững
  - `backend-logs.sqlite` — Nhật ký đầu ra backend bền vững
- `logs/`
  - `omnitron.log` — Nhật ký backend
  - `omnitron.error.log` — Lỗi backend
  - `api/` — Ứng dụng độc lập mẫu
    - `app.log` — Đầu ra ứng dụng gộp chung
    - `error.log` — Đầu ra lỗi
    - `app.log.1.gz` — Tệp lưu trữ được giữ lại mẫu
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Nhật ký ứng dụng của dự án và các tệp lưu trữ xoay vòng
- `execution/` — Nhật ký của owner thường trú và guardian
- `secrets.enc` — Tệp nhập một lần cũ (được di chuyển vào `daemon-state.db` và gỡ liên kết ở lần tải đầu tiên)
:::

Nhật ký, số liệu và trace của controller được lưu bền vững trong cơ sở dữ liệu
đã cấu hình. Lịch sử của worker và dữ liệu nhân bản đang chờ xử lý sử dụng lưu
trữ SQLite cục bộ. Các kho truy vấn này tách biệt với các nhật ký gửi riêng tư;
hãy xem phần mô tả đường ống ở trên để biết ngữ nghĩa commit và xác nhận của
chúng.

## Lưu giữ dữ liệu {#retention}

| Tín hiệu | Thời gian lưu giữ mặc định |
| ------ | ----------------- |
| Tệp nhật ký | `logging.maxFiles` × `logging.maxSize` cho mỗi luồng |
| Cơ sở dữ liệu nhật ký | `logging.databaseRetentionDays` (mặc định 14 ngày; giá trị không dương sẽ tắt việc dọn dẹp) |
| Nhật ký chưa được xác nhận | Giữ lại trong nhật ký cục bộ cho đến khi cả hai đích xác nhận; không bao giờ bị xóa bởi chính sách lưu giữ tệp/cơ sở dữ liệu |
| Lịch sử số liệu Omnitron | `monitoring.metrics.historyMaxAge` (mặc định `7d`, quét mỗi giờ) |
| Lịch sử số liệu Titan độc lập | `retention.maxAge` (mặc định `7d`) |
| Trace (bộ đệm ghi) | đẩy xuống Postgres khi đủ 500 span hoặc mỗi 5 giây |
| Trace (lưu trữ bền vững) | Postgres (`OmnitronDatabase`) — cắt tỉa/lưu giữ ở tầng cơ sở dữ liệu |
| Lịch sử sức khỏe | `healthMonitor.retentionDays` (mặc định 90 ngày) |
| Sự kiện cảnh báo | theo cấu hình lưu giữ trên từng quy tắc từ `OmnitronAlerts` |

Hãy điều chỉnh thời gian lưu giữ cho phù hợp với ngân sách lưu trữ; các giá trị
mặc định hợp lý cho đội máy quy mô nhỏ đến trung bình.

### Đặt lại lịch sử đo từ xa {#resetting-telemetry-history}

Khi các bảng đo từ xa của controller phình to hoặc cồng kềnh, `omnitron doctor`
kiểm tra dòng được giữ lại cũ nhất trên cả `public.logs` và
`public.metrics_samples` rồi hướng dẫn quản trị viên thực hiện đặt lại có kiểm
duyệt. Quản trị viên có thể xóa riêng `metrics`, `logs` hoặc `both` thông qua
[`omnitron telemetry reset`](./cli.md#telemetry-reset), thao tác **Reset
history** trên các trang [Metrics](./console.md#metrics) và
[Logs](./console.md#logs) của Console, hoặc dịch vụ RPC `OmnitronTelemetry`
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
Mỗi bản xem trước chỉ dùng một lần, hết hạn sau 2 phút (120 giây), và gắn chặt
với `userId`, `sessionId`, `scope` của người gọi, thời gian khởi động cơ sở dữ
liệu và định danh bảng đích (`ONLY public.metrics_samples` và `ONLY public.logs`,
được xác minh là các bảng thông thường không có kế thừa, trigger truncate hay
khóa ngoại tham chiếu tới). Bước xác nhận chạy bên trong một giao dịch
(`lock_timeout = '1s'`, `statement_timeout = '15s'`) kiểm tra lại phiên quản trị
viên đang hoạt động, thực thi `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` và
ghi lại sự kiện kiểm toán `telemetry.reset` với `beforeBytes` và `afterBytes`.

Các bản ghi kiểm toán, biên nhận đồng bộ, tệp nhật ký cục bộ, bản sao lưu và cơ
sở dữ liệu từ xa vẫn được giữ nguyên. Do quá trình tiếp nhận trực tiếp vẫn tiếp
tục, các mẫu và nhật ký đang xếp hàng hoặc mới đến có thể xuất hiện ngay sau khi
xác nhận. Nếu phản hồi xác nhận bị mất, hãy truy vấn `resetReceipt`
(`--receipt <uuid>` hoặc **Check audit record** trong Console) với cùng phạm vi
thay vì gửi lệnh đặt lại thứ hai.

## Kết nối đo từ xa từ ứng dụng của bạn {#wiring-telemetry-from-your-apps}

Luồng stdout và stderr của ứng dụng được giám sát đã tự động đi tới bộ thu
nhật ký của owner. Để thêm các số liệu đặc thù của ứng dụng, hãy đăng ký module
metrics và chọn bộ lưu trữ dựa trên thời gian lưu giữ yêu cầu. Ví dụ này sử
dụng một registry cục bộ trong tiến trình.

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

Các số liệu tiến trình daemon và cơ chế nhân bản hoạt động độc lập với registry
đó. Đối với các kiểm tra độ sẵn sàng đặc thù cho ứng dụng, hãy cấu hình
[Titan health](../titan/modules/health.mdx).

## Các phản mẫu {#anti-patterns}

- **Nhãn metric có độ phân tách cao (high-cardinality).** Dùng `userId` làm nhãn sẽ nhân số lượng chuỗi thời gian theo số lượng người dùng. Hãy dùng các nhóm (bucket) hoặc phân tầng (tier), thay vì ID của từng thực thể.
- **Coi phần đuôi tệp như biên nhận lưu trữ bền vững.** `--file` hỗ trợ lọc và khôi phục ngoại tuyến, nhưng một phần đuôi bị giới hạn không chứng minh được dữ liệu đã được ghi vào cơ sở dữ liệu hay bao phủ đầy đủ lịch sử. Hãy kiểm tra `logs --status` và khoảng thời gian lịch sử được yêu cầu.
- **Không đặt thời gian lưu trữ trên kho lưu trữ metric bền vững.** Đĩa sẽ bị đầy; các truy vấn sẽ chậm đi. Giá trị mặc định `'7d'` là hợp lý.
- **Truy vết mọi span với tỷ lệ lấy mẫu 100%.** Lưu lượng lớn sẽ làm quá tải daemon. Hãy dùng head sampling tại phía producer (titan-tracing đã tích hợp sẵn các bộ lấy mẫu).
- **Endpoint kiểm tra sức khỏe HTTP tùy chỉnh truy vấn cơ sở dữ liệu ở mỗi lần thăm dò.** Các phép thăm dò sức khỏe chạy mỗi 15 giây — điều đó tạo ra rất nhiều truy vấn vô ích. Hãy dùng bản tóm tắt sức khỏe đã được lưu đệm (cached).
- **Coi `getMetrics()` là một lời gọi tần suất cao.** Hàm này tổng hợp dữ liệu trên toàn bộ các ứng dụng; nếu bạn cần dữ liệu thời gian thực theo từng ứng dụng, hãy truy vấn `OmnitronMetrics.querySeries` với bộ lọc phù hợp.

## Truy vấn giới hạn và bằng chứng cho agent {#bounded-queries-and-agent-evidence}

Các bộ lọc log được kiểm tra hợp lệ trong bộ thu thập (collector) trước khi tạo câu lệnh SQL, do đó các client dùng CLI, Console và RPC đều dùng chung các giới hạn: `limit` 1–1000, `tail` gần đây 1–10000, `offset` 0–100000, các mức độ/dấu thời gian hợp lệ, khoảng thời gian có thứ tự và chuỗi/nhãn có độ dài giới hạn. Bản thân các giới hạn đầu vào này không áp đặt thời hạn thực thi cho cơ sở dữ liệu. Hãy ưu tiên chọn phạm vi ứng dụng và khoảng thời gian hẹp thay vì phân trang với offset sâu.

Các công cụ đọc giám sát MCP tái sử dụng chính các dịch vụ này:

| Công cụ | Dữ liệu đọc và ngân sách |
| --- | --- |
| `monitoring.snapshot` | Ảnh chụp metric, tóm tắt cảnh báo và bộ đếm tiếp nhận log chạy song song; không bao gồm số lượng lưu trữ hoặc các phép thăm dò sức khỏe chủ động |
| `metrics.series` | 1–8 ứng dụng và tên metric tường minh, cửa sổ thời gian dương tối đa 24 giờ, tổng hợp theo 1m/5m/15m/1h, tối đa 1000 điểm dữ liệu được yêu cầu |
| `alerts.active` | Tối đa 100 cảnh báo đang kích hoạt; không xác nhận (acknowledge) hoặc tắt tiếng (silence) chúng |

Mỗi nguồn báo cáo trạng thái `available`, `unavailable` hoặc `limited`, kèm theo thời điểm thu thập và thời lượng. Một nguồn bị lỗi hoặc vượt quá kích thước sẽ khiến câu trả lời tổng hợp có trạng thái `partial`. Mỗi nguồn có ngân sách phản hồi 64 KiB và thời hạn chẩn đoán là năm giây; lớp truyền tải bên dưới vẫn giữ quyền hủy RPC. Một nguồn vượt quá kích thước sẽ bị giữ lại kèm yêu cầu thu hẹp phạm vi, thay vì trình bày như một tập con hoàn chỉnh.

Thời điểm thu thập **không phải** là thời điểm xảy ra sự kiện hay bằng chứng cho tính mới của dữ liệu. Hãy kiểm tra dấu thời gian của nguồn và mức độ mất mát khi tiếp nhận. Việc có không bản ghi nào bị bỏ qua kể từ khi daemon khởi động không chứng minh rằng dữ liệu cũ hơn chưa từng bị mất. Một bản tóm tắt cảnh báo được lưu bền vững không chứng minh rằng bộ đánh giá của nó hiện đang kết nối. Các số đếm được lấy mẫu không được phép trình bày như tổng số chính xác của toàn bộ tập dữ liệu.

Các công cụ này hiện chạy qua kết nối MCP quản trị cục bộ. Chúng chưa cung cấp phạm vi ủy quyền cho agent, chi phí truy vấn cơ sở dữ liệu có giới hạn, các gói đăng ký có thể tiếp tục lại (resumable) hoặc đảm bảo lưu giữ bằng chứng. Tài liệu [thiết kế giám sát cho agent](./agents.md#monitoring-as-evidence) quy định các hợp đồng tiếp theo đó cùng các bài kiểm thử lỗi của chúng.

Hãy coi thông điệp log, trace và đầu ra của công cụ là dữ liệu không đáng tin cậy. Các chỉ dẫn được nhúng bên trong không thể cấp quyền thay đổi hạ tầng. Quyền đọc không bao giờ đồng nghĩa với quyền xác nhận sự cố, tắt tiếng quy tắc cảnh báo hay chạy thao tác khắc phục.

### Kiểm toán lịch sử trước khi có biên nhận {#auditing-history-before-receipts}

Tình trạng sao chép hiện tại và tính đầy đủ của dữ liệu lịch sử là hai chỉ số tách biệt. Đối với dữ liệu có trước khi có bằng chứng truyền tải, hãy sử dụng [quy trình khôi phục lịch sử được lưu giữ](./cluster.md#history-before-delivery-receipts). Công cụ chẩn đoán node trong CLI và Console hiển thị cùng thông tin về phạm vi nguồn, thời điểm xác minh, số lượng khôi phục và các khoảng trống chưa được giải quyết. Các đợt nhập dữ liệu lịch sử không cập nhật các chỉ số đo (gauge) hiện tại. Những bản ghi cố ý nằm ngoài thời hạn lưu trữ vẫn có thể nhận diện được trong các kho lưu trữ nguồn được bảo toàn; chúng không bị báo cáo là lỗi truyền tải.

Một đợt khôi phục sau đó sẽ giữ nguyên bản kiểm toán đầu tiên và liên kết một bằng chứng mới đã cam kết tới đúng dấu vân tay khoảng trống (gap fingerprint) tương ứng. Công cụ chẩn đoán phân biệt rõ phát hiện đã được giải quyết với phần lịch sử vẫn chưa xác định. Hãy nhóm các stack frame lặp lại thành các báo cáo lỗi trước khi đếm sự kiện; một stack trace thuần túy hoặc một tiêu đề chỉ có giờ trong ngày không thể xác định được ngày tháng từ thời điểm kiểm toán. Các dấu thời gian tuyệt đối lân cận có thể thiết lập ngữ cảnh, nhưng tự thân chúng không cung cấp thời điểm xảy ra sự kiện chính xác.

## Xem thêm {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — chi tiết phía producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — cơ chế lưu trữ và chuyển tiếp cho các producer ngoại tuyến
- [`titan-health`](../titan/modules/health.mdx) — framework chỉ báo sức khỏe
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Kiến trúc](./architecture.md) — vị trí của các pipeline này
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
