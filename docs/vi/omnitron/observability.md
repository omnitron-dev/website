---
sidebar_position: 10
id: "vi/omnitron/observability"
slug: "/vi/docs/omnitron/observability"
title: "Khả năng quan sát"
description: "Cách logs, metrics, traces và tín hiệu trạng thái (health) luân chuyển qua Omnitron."
locale: "vi"
canonicalId: "omnitron/observability"
canonicalSha256: "1ee6f375fafaf858"
---

# Khả năng quan sát {#observability}

Các ứng dụng được giám sát có thể phát sinh logs, metrics, traces và các tín hiệu kiểm tra trạng thái (health) thông qua Titan và Omnitron. Những tín hiệu khả dụng phụ thuộc vào các module của ứng dụng, phần instrumentation (thu thập dữ liệu đo lường) và bộ lưu trữ đã cấu hình. Một daemon đang chạy không đồng nghĩa với việc instrumentation đã đầy đủ. Cấu hình cơ sở không yêu cầu triển khai riêng Prometheus, Loki hay Tempo.

Trang này mô tả toàn bộ các pipeline đó từ đầu đến cuối để bạn biết cần
điều chỉnh thiết lập nào và kiểm tra bộ lưu trữ nào khi có sự cố
xảy ra.

Đã được kiểm chứng đối chiếu với `apps/omnitron/src/{observability,monitoring,services}/`.

## Bốn pipeline {#the-four-pipelines}

| Tín hiệu | Thành phần phụ trách | Lưu trữ | Giao diện truy xuất |
| ------ | ----- | ------- | -------- |
| **Logs** | Thu thập từ Titan PM + `LogManager` + `LogCollectorService` | Nhật ký phân phối SQLite riêng; tệp theo từng ứng dụng; bảng `logs` trên PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrics** | `MetricsBridge`, bộ lưu trữ Titan và `OmnitronSync` | PostgreSQL trên controller, lịch sử SQLite và outbox trên worker | CLI và Console truy vấn `OmnitronMetrics` |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), có bộ đệm ghi | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Health** | `OmnitronHealth` (probe ứng dụng/hạ tầng) + trình giám sát trạng thái `OmnitronNodes` (toàn cụm) | Cửa sổ trượt trong state-store / lịch sử node | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM thiết lập bộ thu thập đầu ra trước khi tiến trình sẵn sàng, bao gồm cả các worker được thay thế bởi một pool. Một trình đọc UTF-8 xử lý từng pipe từ lúc khởi tạo tiến trình cho đến EOF. Khi quá trình khởi tạo thất bại, không cần phải có sẵn `WorkerHandle` thì đầu ra mới đến được bộ lưu trữ. Stdout và stderr từ các thực thể tiến trình khác nhau được lắp ghép tách biệt. Cùng một bản ghi chuẩn hóa sẽ cung cấp dữ liệu cho tệp tin, cơ sở dữ liệu và quá trình nhân bản.

Các tệp phân phối cục bộ là `data/application-logs.sqlite` và `data/backend-logs.sqlite` nằm trong thư mục lưu trữ Omnitron đã cấu hình. Chúng sử dụng SQLite WAL với `synchronous=FULL` và quyền truy cập riêng tư. Các thông điệp đang chờ xử lý và các bản ghi đã hoàn tất vẫn tồn tại qua quá trình thay thế tiến trình. Không áp dụng cơ chế loại bỏ cũ nhất trước (oldest-first eviction) đối với các nhật ký chưa được xác nhận. Cơ chế khôi phục kiểm tra danh tính lần khởi động máy chủ (host boot) và thời điểm bắt đầu tiến trình của bên ghi, không chỉ dựa vào PID. Nó định kỳ kiểm tra lại các bản ghi chưa hoàn thiện, nhờ đó một backend cũ bị dừng đột ngột sau khi bàn giao sẽ không khiến chúng bị mắc kẹt cho đến lần khởi động lại tiếp theo. Nếu không thể xác minh vòng đời của bên ghi ban đầu, các byte đó vẫn ở trạng thái chờ kèm theo chẩn đoán rõ ràng; chúng không bị kết thúc trong khi bên ghi vẫn có thể đang lắp ghép chúng. Trên macOS, mọi trình đọc tiến trình đều sử dụng UUID của phiên khởi động và dấu thời gian khởi tạo được thu thập rõ ràng theo UTC. Các dấu thời gian kiểu cũ (legacy) không lưu giữ múi giờ: việc thay đổi cách biểu diễn hoặc danh tính pha trộn giữa legacy/UTC không chứng minh được rằng bên ghi đã thoát. Các byte chưa hoàn thiện của nó vẫn ở trạng thái chờ cho đến khi ghi nhận tiến trình kết thúc ở cấp hệ thống hoặc có sự thay đổi phiên khởi động máy chủ đã được xác minh. Nếu bộ thu thập không thể ghi vào nhật ký giao dịch (journal) của mình, pipe sẽ bị tạm dừng và cùng khung dữ liệu đó sẽ được thử lại. Hãy giám sát dung lượng lưu trữ khả dụng: áp lực ngược (backpressure) cuối cùng có thể chặn một ứng dụng tiếp tục ghi vào pipe đã đầy.

Phản hồi của cơ sở dữ liệu chỉ được xác nhận sau khi giao dịch bao quanh nó đã commit thành công. Xác nhận trên PostgreSQL yêu cầu `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` và bảng `logs` có ghi WAL (logged table). SQLite bền vững yêu cầu WAL với `FULL`/`EXTRA`, hoặc rollback journal trên đĩa với `EXTRA`. Các hàng cục bộ của nút phụ (slave) và hộp thư đi nhân bản (replication outbox) dùng chung một giao dịch. Các lần thử lại vẫn giữ nguyên ID gốc; nội dung xung đột dưới một ID đã tồn tại sẽ được giữ lại và báo cáo, không bao giờ bị ghi đè.

Các lỗi cơ sở dữ liệu và hộp thư đi sử dụng trình định dạng chẩn đoán có giới hạn kích thước của Titan, bao gồm cả các lỗi kết nối bên dưới của một `AggregateError` có thông điệp rỗng. Các định dạng thông tin xác thực phổ biến đều được che giấu. Một xác nhận thất bại sẽ từ chối đợt xả dữ liệu hiện tại và giữ lại chính các bản ghi đó cho lần thử lại sau; nó không lặp lại ngay lập tức trong quá trình xác nhận của owner hoặc khi tắt máy. Trạng thái tiếp nhận trên CLI và Console sử dụng cùng một nguồn đọc và hiển thị riêng biệt các lỗi tiếp nhận, lỗi local-journal và lỗi owner-journal. Một lỗi rỗng được báo cáo bởi backend phiên bản cũ vẫn được coi là lỗi, kèm theo thông báo rõ ràng rằng chi tiết lỗi không khả dụng.

Quá trình chiếu ra tệp (file projection) có cơ chế xác nhận riêng. Trước khi ghi nối thêm, nhật ký giao dịch ghi lại danh tính tệp và vị trí offset ban đầu. Sau sự cố, các byte hoàn chỉnh khớp nhau được chấp nhận một lần; phần ghi nối thêm bị gián đoạn đã được chứng minh sẽ được phát lại từ vị trí offset đó. Các byte không liên quan hoặc đã bị thay thế sẽ tạo ra chẩn đoán và được giữ nguyên vẹn. Quá trình xoay vòng (rotation) và nén tệp được thực hiện tuần tự với các thao tác ghi nối thêm. Chính sách lưu giữ tệp có thể xóa các bản lưu trữ lịch sử đã được xác nhận theo `maxSize`/`maxFiles`; nó không loại bỏ các bản ghi đang chờ phân phối.

### Thời gian và thông điệp nhiều dòng {#time-and-multiline-messages}

- Một thông điệp có cấu trúc sẽ giữ nguyên dấu thời gian được cung cấp. PostgreSQL lưu trữ đến đơn vị micro giây; dấu thời gian gốc cũng được lưu giữ trong siêu dữ liệu thu thập. Việc sắp xếp thứ tự không bao giờ tự tạo ra phần thập phân của giây. Số thứ tự thu thập và ID ổn định được tách biệt khỏi thời gian sự kiện.
- Các thông điệp không có cấu trúc mang thời điểm tiến trình cha đọc lần đầu tiên từ pipe. Đó là thời gian thu thập, không phải bằng chứng về thời điểm tiến trình con tạo ra văn bản. Chi tiết bản ghi xác định rõ loại thời gian `reported`, `captured`, `inferred` hoặc `observed` kiểu cũ.
- Các dòng JSON xác định ranh giới rõ ràng. Các dòng tiếp nối được thụt lề và stderr không cấu trúc liên tiếp được lắp ghép theo từng tiến trình/luồng cho đến ranh giới có cấu trúc tiếp theo hoặc sau 100 ms thời gian rỗi. Đầu ra văn bản thuần tùy ý không có giao thức ranh giới thông điệp phổ quát; hãy sử dụng JSON có cấu trúc phân tách bằng ký tự xuống dòng để có ranh giới chính xác do ứng dụng định nghĩa.
- Một bản ghi nhiều dòng đang chờ xử lý được ghi vào journal trước khi được coi là đã chấp nhận. Nếu owner bị gián đoạn, các byte đó vẫn có thể khôi phục được. Các dòng vật lý lớn hơn 256 KiB sử dụng các phân mảnh liên kết; các bản ghi nhiều dòng quá khổ giữ lại một tham chiếu tiếp nối. Ranh giới phân mảnh là siêu dữ liệu rõ ràng, chứ không phải văn bản bị loại bỏ.
- Các tiêu đề định dạng đẹp chỉ chứa giờ trong ngày đòi hỏi phải suy luận ngày. Đầu ra lịch sử không có ngày tháng vẫn giữ nguyên tính không chắc chắn; triển khai này không tự ý bịa đặt ngược dấu thời gian cho các tệp cũ.

### Tệp nhật ký và lỗi khởi động {#files-and-startup-failures}

Các ứng dụng độc lập ghi vào `logs/{app}/app.log`; các ứng dụng thuộc dự án ghi vào `projects/{project}/{stack}/logs/{app}/app.log`. Các bản ghi lỗi (error) và nghiêm trọng (fatal) cũng được ghi vào `error.log`. Các tệp JSON bao gồm siêu dữ liệu thu thập `_omnitron`. Tiến trình nền (daemon) ghi vào `logs/omnitron.log`. Các giá trị mặc định vẫn là `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; cấu hình ghi đè theo từng ứng dụng sử dụng `observability.logging`.

Các trình bảo vệ đầu vào gốc (native entry guards) bao phủ quá trình import và khởi tạo trước khi Titan sẵn sàng. Chúng báo cáo đồng bộ một lỗi có cấu trúc kèm theo thời gian UTC, ID, thành phần và stack trace ra stderr, đồng thời lưu giữ một tệp nguồn riêng tư trong `$OMNITRON_HOME/data/startup-failures`. Backend hoạt động tiếp theo sẽ nhập các tệp đó thông qua nhật ký giao dịch bền vững của mình với một điểm kiểm tra nhập nguyên tử (atomic import checkpoint). Việc khởi động lại nhiều lần không làm trùng lặp bản ghi. Hãy giữ lại các tệp nguồn này làm bằng chứng; lỗi bộ lưu trữ vẫn có thể khiến stderr trở thành đích đến khả dụng cuối cùng.

Phần đuôi nhật ký trong bộ nhớ (in-memory tail) là một chế độ xem tiện lợi có giới hạn. Lịch sử cơ sở dữ liệu, dữ liệu chờ phân phối bền vững và các tệp đã xoay vòng có thời gian lưu giữ và mức độ khả dụng khác nhau; một cửa sổ trực tiếp đã đầy không phải là bằng chứng cho thấy không còn bản ghi nào khác tồn tại.

Quá trình chiếu ra tệp trong `LogManager.dispose()` có ngân sách thời gian mặc định là năm giây, có thể cấu hình qua `LogManagerConfig.shutdownProjectionTimeoutMs`. Một bản ghi đang xử lý sẽ hoàn tất trước khi journal đóng lại; bản ghi tiếp theo sẽ bị hoãn khi hết ngân sách thời gian. Điều này giới hạn thời gian xả hàng tồn đọng, chứ không giới hạn một lời gọi I/O của hệ điều hành đang bị kẹt. Các bản ghi bị hoãn và ý định ghi nối thêm vẫn nằm trong SQLite và được phát lại sau lần khởi động tiếp theo với cùng ID và offset. Nhiều bên gọi giải phóng (disposal) đồng thời sẽ cùng chờ một kết quả hoàn tất. Điều này ngăn một lượng lớn tệp phái sinh tồn đọng giữ biên nhận tắt của owner vô thời hạn; nó không loại bỏ hoặc xác nhận các bản ghi chưa được ghi. Một lời gọi `flush()` tường minh bên ngoài quá trình giải phóng vẫn sẽ chờ thao tác chiếu ra tệp hoàn tất.

### Nhật ký của owner và supervisor {#owner-and-supervisor-journals}

Execution owner thường trú sở hữu các worker pool ngay cả khi backend bị thay thế. Đầu ra stdout có cấu trúc của nó bao gồm lý do thay thế worker (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) và các sự kiện thoát tiến trình. Nếu chỉ giữ lại stderr thì sẽ mất các sự kiện này, bao gồm cả các lỗi do trình ghi nhật ký JSON phát ra.

Các tác vụ launchd được tạo ra đều giữ lại cả stdout và stderr. Ở chế độ thường trú, owner ghi vào `$OMNITRON_HOME/execution/owner-service.log` và trình giám sát backend (backend guardian) ghi vào `$OMNITRON_HOME/execution/supervisor.log` (nằm trong thư mục thực thi đã cấu hình khi được ghi đè). Việc kết xuất unit bằng lập trình có thể thiết lập `stdoutLog` riêng biệt; nếu không, cả hai luồng sẽ dùng chung `stderrLog`. Các đường dẫn loại bỏ đầu ra, đường dẫn tương đối và đường dẫn chứa ký tự điều khiển đều bị từ chối. Các unit systemd được tạo ra sẽ định tuyến tường minh cả hai luồng tới journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Các nhật ký supervisor gốc của hệ thống này tách biệt với kho lưu trữ nhật ký ứng dụng và chính sách lưu giữ của nó. Hãy áp dụng chính sách lưu giữ journal của máy chủ hoặc xoay vòng tệp cho chúng. Việc chỉnh sửa một unit đã cài đặt không kết nối lại các bộ mô tả tệp (file descriptors) của một tiến trình đang chạy. Hãy rà soát định nghĩa cũ và mới, giữ nguyên cấu hình runtime và cấu hình riêng tư ban đầu, đồng thời lên lịch khởi động lại owner có kiểm soát; thao tác này sẽ khởi động lại các ứng dụng của owner. Một đợt bàn giao chỉ riêng backend sẽ giữ nguyên việc ghi nhật ký của owner. Các bản ghi đã bị loại bỏ bởi một unit cũ hơn không thể khôi phục lại được.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc & trả về các bản ghi (lưu ý: bộ lọc toàn văn là `search`, không phải `grep`; phân trang bằng `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Trả về `tail` bản ghi gần nhất (mặc định 100) theo thứ tự thời gian — dùng cơ chế poll để theo dõi gần thời gian thực |
| `getLogStats()` | Số lượng lưu trữ chính xác và phạm vi kho lưu trữ; đây là truy vấn phân tích, không phải kiểm tra sức khỏe bằng poll |
| `getIngestionStats()` | Khả năng thu thập, số bản ghi/byte đang chờ xử lý bền vững, lỗi của owner, lần commit DB được xác nhận gần nhất và lỗi ghi gần nhất; chi phí thấp khi poll |

`streamLogs` là một lời gọi lấy "các bản ghi gần đây" thân thiện với việc poll hơn là một đăng ký đẩy dữ liệu (push subscription). `since` bao gồm cả mốc thời gian biên của nó; hãy khử trùng lặp theo ID hàng. Phản hồi bị giới hạn bởi `tail`, vì vậy hãy sử dụng `queryLogs` để kiểm tra toàn bộ cửa sổ lịch sử hoặc các đợt tăng đột biến lớn hơn phần đuôi trực tiếp.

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

Mục **Logs** trên Console và lệnh `omnitron logs --status` sử dụng cùng dữ liệu đọc từ `OmnitronLogs.getIngestionStats()`. Trạng thái này mô tả backend đang kết nối; việc chọn một nút từ xa trong bảng nhật ký không biến bộ đếm tiếp nhận cục bộ thành bằng chứng từ xa. Hãy kiểm tra thông tin chẩn đoán nhân bản của nút đối với đường dẫn phân phối từ xa.

`lastCommitAt` là thời điểm một giao dịch cơ sở dữ liệu commit thành công, không phải dấu thời gian sự kiện mới nhất. `journal.pending` bao gồm các bản ghi đang chờ phân phối, và `journal.assembling` xác định các thông điệp vẫn đang được ghép nối. `ownerPending` là lượng tồn đọng quan sát được ở owner. `lastError`, `ownerError` và các lỗi journal giải thích nguyên nhân thất bại; giá trị bằng 0 ở một backend không khả dụng hoặc phiên bản cũ hơn không bao giờ được thay thế cho bằng chứng. Các bộ đếm mô tả vòng đời của bộ thu thập này, không phải bằng chứng rằng dữ liệu lịch sử chưa bao giờ bị mất.

`capture: legacy-owner` biểu thị rõ ràng rằng owner đang chạy thiếu giao thức bền vững. Một bản cập nhật chỉ riêng backend không thể sửa chữa cơ chế cắt cụt dữ liệu cũ, hàng tồn đọng sự kiện dễ bay hơi hoặc các dấu thời gian pipe bị thiếu của nó. Việc cập nhật owner yêu cầu khởi động lại ứng dụng đã được phê duyệt. Không sử dụng một backend cũ với một owner mới như một giải pháp khôi phục im lặng: hãy khôi phục một cặp owner/backend tương khớp, đồng thời bảo toàn toàn bộ các journal.

Trước khi thay thế một owner cũ, hãy lưu lại chính xác cặp phiên bản phát hành owner/backend, cấu hình giám sát, danh mục ứng dụng, cấu hình khởi động lại và các bản sao lưu SQLite trực tuyến. Chuẩn bị cả bản ứng viên và bản khôi phục với cùng một tập phụ thuộc khép kín. Trước khi dừng các ứng dụng, hãy đọc các khai báo khởi tạo (bootstrap declarations) của chúng trong các tiến trình cô lập bằng bản ứng viên, tệp thực thi Node và các tham số preload thực tế trên máy chủ, cùng thư mục làm việc của daemon. Chỉ riêng việc kiểm tra import gói là chưa đủ để kiểm chứng quá trình nạp tiến trình con. Các preload của framework phải phân giải được từ runtime đã cài đặt ngay cả khi daemon thay đổi thư mục làm việc; hãy bảo toàn thư mục mà các định nghĩa ứng dụng nhìn thấy. Rút tải các ứng dụng một cách nhẹ nhàng, dừng cả hai trình giám sát, thay thế owner và backend như một cặp đã được rà soát, sau đó khôi phục danh mục và trạng thái theo dõi đã lưu. Việc khởi động lại owner không thể chuyển giao các pipe và worker thread hiện có; nó cần một khoảng thời gian bảo trì ứng dụng có kiểm soát ngay cả khi các đợt bàn giao backend thông thường diễn ra liền mạch.

Chỉ chấp nhận quá trình chuyển đổi sau khi CLI và Console báo cáo thu thập bền vững, cơ sở dữ liệu có commit được xác nhận, không có lỗi owner/journal và các bản ghi đang chờ xử lý đều đã được xác nhận. Hãy xác minh sức khỏe ứng dụng, tiến trình RPC/nhân bản và các danh tính thử nghiệm bất biến như các bước kiểm tra riêng biệt. Chỉ riêng một tiến trình đang chạy là chưa đủ. Việc khôi phục (rollback) sẽ khôi phục cặp phiên bản phát hành và cấu hình giám sát đã lưu, giữ lại toàn bộ dữ liệu hiện tại và các nhật ký phân phối; không khôi phục bản chụp cơ sở dữ liệu cũ đè lên các bản ghi mới hơn. Các bản ghi lịch sử không có bằng chứng thu thập ban đầu vẫn giữ nguyên hạn chế đó sau khi nâng cấp; dấu thời gian ban đầu của chúng không thể tái tạo lại bằng cách gắn nhãn lại.


Các hàng nhật ký rút gọn hiển thị thời gian sự kiện; siêu dữ liệu mở rộng bao gồm ID thu thập, tiến trình, luồng, số thứ tự, dấu thời gian đầy đủ và cơ sở thời gian. Đầu ra JSON của CLI bao gồm cùng siêu dữ liệu đó. `LogEntryDto.timestamp` vẫn giữ nguyên đơn vị mili giây epoch để đảm bảo tính tương thích; hãy sử dụng siêu dữ liệu để kiểm tra độ chính xác thập phân ban đầu.

## Chỉ số (Metrics) {#metrics}

### Luồng xử lý {#flow}

Daemon thu thập các quan sát tiến trình thông qua Titan. Các mẫu dữ liệu từ worker được ghi vào lịch sử cục bộ và hộp thư đi sao chép (replication outbox) trong cùng một giao dịch SQLite. Controller kéo các mục đang chờ xử lý về và ghi lịch sử kết quả vào PostgreSQL. Cả CLI và Console đều đọc cùng dữ liệu chẩn đoán lưu trữ này. Xem thêm [luồng dữ liệu chỉ số](./architecture.md#data-flow--metrics-aggregation).

### Lưu trữ bền vững và xác nhận chỉ số {#metric-persistence-and-confirmation}

Lịch sử chỉ số của daemon sử dụng các SQL adapter của Titan: PostgreSQL trên các node master và SQLite trên các slave daemon đã cập nhật. Các truy vấn lịch sử từ Console, công cụ chẩn đoán CLI và chỉ báo sức khỏe `metrics-storage` đều trỏ về cùng một kho lưu trữ đó. Không có bảng chỉ số chỉ-ghi (write-only) thứ hai nào được duy trì.

- Một lời gọi thu thập cục bộ sẽ đưa phép đo vào hàng đợi. `flush()` xác nhận rằng bộ lưu trữ được chọn đã hoàn tất các thao tác ghi trong hàng đợi; `recordDurable()` trả về biên nhận cam kết bền vững hoặc từ chối (reject).
- Một slave cam kết nguyên tử (atomically) từng chỉ số cùng với mục tương ứng trong hộp thư đi sao chép. Hàng đợi chờ của nó được bảo toàn qua các lần thay thế daemon và kết nối lại cơ sở dữ liệu.
- Một master cam kết nguyên tử chỉ số nhận được và kết quả `sync_ingested`. Nếu phản hồi bị thiếu, mục nguồn vẫn giữ trạng thái chờ; việc phát lại (replay) sẽ trả về kết quả hiện có mà không ghi trùng chỉ số hai lần.
- Dấu thời gian gốc của mẫu dữ liệu và nhãn node nguồn được giữ nguyên qua quá trình truyền tải. Registry Prometheus trực tiếp được cập nhật sau khi cam kết và không phải là cơ sở dữ liệu lịch sử.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Lệnh đầu tiên bao gồm `storage.status` cùng phần tóm tắt/chi tiết giống với nội dung hiển thị trên trang Metrics của Console. Cả CLI và Console đều diễn giải `MetricsStorageStatus` thông qua `metricsStorageReading(status, now?)` từ `@omnitron-dev/omnitron/metrics-storage-reading`, trả về `{ severity, summary, detail }`. Hàm này phân biệt bộ lưu trữ bền vững, bộ lưu trữ tạm thời (volatile) và không xác định, số mẫu/byte đang chờ trong hàng đợi, các lượt ghi đã hoàn tất, lỗi, lỗi duy trì lưu trữ (bao gồm các lượt PostgreSQL vacuum/WAL/ngân sách thời gian bị hoãn) và các mất mát đã biết. Các bộ đếm thu thập/ghi mô tả thực thể MetricsService hiện tại, bao gồm cả các lượt thử lại đã xác nhận. Lịch sử đã nhập và các cam kết sao chép đến đều có bằng chứng riêng; các bộ đếm biên nhận sao chép lưu giữ kỷ nguyên theo dõi (tracking epoch) của chúng trên đĩa. Một lời gọi RPC thành công hoặc một hàng đợi trống không thể thay thế cho xác nhận từ cơ sở dữ liệu.

Bản di trú (migration) `015_persistent_metrics` tạo bảng `metrics_samples` của Titan và các chỉ mục thông qua vòng đời migration dựa trên Kysera sẵn có của Omnitron. Đối với backend thường trú (resident backend), hãy chuẩn bị/áp dụng chuyển đổi schema bổ sung đã được rà soát trước khi bàn giao; giữ lại nguyên vẹn runtime khôi phục (rollback) và biên nhận của nó. Không chạy down migration để khôi phục backend. Các bản cập nhật slave sử dụng trình khởi tạo schema SQLite cục bộ. Ứng dụng không cần phụ thuộc trực tiếp vào Kysera.

Các biên nhận cũ chưa được xác minh được giữ lại làm bằng chứng lịch sử. Việc nâng cấp không thể tự động chứng thực chúng. `omnitron --json node reconcile <node>` đối chiếu các payload chỉ số được giữ lại với cơ sở dữ liệu; `--restore` sửa chữa tường minh các mẫu bị thiếu và ghi nhận các bằng chứng cam kết mới. Các khẳng định ban đầu vẫn không thay đổi. Console và CLI hiển thị việc xác minh/khôi phục sau đó một cách tách biệt; xem [giới hạn đối soát và khôi phục](./cluster.md#reconcile-historical-metric-receipts). Bản cập nhật master cải thiện xác nhận cho các lượt gửi mới ngay lập tức; trình tạo polling nguồn chỉ chuyển sang hộp thư đi nguyên tử sau khi backend của nó được cập nhật.

Các bộ đệm thu thập thông thường có giới hạn dung lượng và mang tính tạm thời trước khi cam kết. Mặc định là 50.000 mẫu / 16 MiB; tình trạng tràn bộ đệm được báo cáo, tuyệt đối không được xác nhận là đã lưu bền vững. Lịch sử biểu đồ sử dụng `monitoring.metrics.historyMaxAge` (mặc định `7d`), truyền vào chính sách lưu giữ của Titan. Ví dụ, `historyMaxAge: '24h'` giữ dữ liệu trong một ngày. Trường số cũ `monitoring.metrics.retention` không kiểm soát lịch sử SQL. Việc cắt tỉa lịch sử biểu đồ và cắt tỉa các mục sao chép đã gửi là hai thao tác tách biệt. Xem [hợp đồng chỉ số Titan](../titan/modules/metrics.mdx) để biết các lời gọi bền vững, thiết lập cơ sở dữ liệu, ngân sách truy vấn và các storage adapter tùy chọn.

### Phía tạo dữ liệu — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` là cầu nối bên trong daemon thực hiện:

- Lưu trữ `MetricsService` dùng chung cho các dịch vụ của daemon.
- Đẩy các chỉ số nội bộ của daemon (số lượt gọi RPC, sự kiện giám sát ứng dụng, kết quả bộ đối soát hạ tầng) vào kho lưu trữ theo cùng nhịp độ với các chỉ số phía ứng dụng.
- Tạo các chuỗi dữ liệu `omnitron_*` cấp daemon song song với các chuỗi dữ liệu theo từng ứng dụng.

### Chỉ số ứng dụng và sao chép trên worker {#application-metrics-and-worker-replication}

Import `TitanMetricsModule` cho các công cụ đo đạc dành riêng cho ứng dụng. Một registry ứng dụng trong bộ nhớ giữ lại các mẫu dữ liệu trong tiến trình đó. Hãy cấu hình một storage adapter bền vững khi ứng dụng cần lịch sử lưu giữ riêng. [Hướng dẫn chỉ số Titan](../titan/modules/metrics.mdx) trình bày cách ghi nhận, truy vấn và xả (flush) các mẫu dữ liệu.

Daemon lấy mẫu các tiến trình mà nó giám sát. Một worker ghi các mẫu và mục sao chép trong một giao dịch SQLite duy nhất. Controller kéo các mục qua mạng mesh đã xác thực, cam kết bằng chứng bàn giao và gửi xác nhận về nguồn. Sử dụng `omnitron --json metrics` và công cụ chẩn đoán node để kiểm tra tính bền vững và lượng tồn đọng sao chép. Các nguồn cũ hơn có thể có phạm vi bằng chứng khác nhau.

### Phía đọc dữ liệu — `OmnitronMetrics` (từ `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon đăng ký facade `OmnitronMetricsRpcService` được bảo vệ theo vai trò phía trên dịch vụ chỉ số của Titan. Ứng dụng web và CLI sử dụng cùng các hợp đồng này.

Xem [tài liệu titan-metrics](../titan/modules/metrics.mdx) để biết đầy đủ API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` và các thao tác bảo trì bị hạn chế quyền.

### Endpoint thu thập Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` chạy một HTTP server độc lập nhỏ gọn *song song* với bề mặt RPC, để một Prometheus hiện có có thể thu thập (scrape) trực tiếp từ daemon:

- `GET /metrics` → xuất dữ liệu Prometheus dạng text/plain (`metrics.getPrometheusText()`, sau khi làm mới các gauge theo từng ứng dụng).
- `GET /healthz` (và `/health`) → `ok` cho các probe kiểm tra trạng thái sống (liveness probe).
- Mọi đường dẫn khác → 404; các phương thức khác GET → 405.

Cổng mặc định là `httpPort + 3` (≈ `9803`); nó gắn kết (bind) vào **`127.0.0.1` theo mặc định** để các bộ đếm tổng hợp không bị lộ ra toàn mạng. Để thu thập từ xa, hãy bind `0.0.0.0` **và** đặt bearer token (`authToken`) — khi đó `/metrics` yêu cầu `Authorization: Bearer <token>` (so sánh thời gian hằng số); `/healthz` vẫn mở công khai. Việc bind vào địa chỉ không phải loopback mà không có token sẽ ghi log cảnh báo mức độ cao.

Do đó, nguyên tắc cơ bản "không cần triển khai Prometheus riêng" vẫn giữ nguyên — nhưng nếu bạn *có* chạy Prometheus, đây là endpoint để trỏ tới thay vì đi qua đường đọc RPC.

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

Đây là ảnh chụp chuẩn xác cho câu hỏi "mọi thành phần đang sử dụng bao nhiêu tài nguyên" — được dùng bởi các ô tổng quan trên trang điều khiển (dashboard).

### Giao diện CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Đối với các truy vấn chuỗi thời gian (`OmnitronMetrics.querySeries`), hãy dùng ứng dụng web — `OmnitronMetrics` là một dịch vụ lưu trú trên daemon, nên không thể truy cập qua `omnitron exec` (vốn chỉ nhắm tới các dịch vụ chạy bên trong một ứng dụng được quản lý).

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

### Dịch vụ RPC `OmnitronTraces` {#omnitrontraces-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `ingestSpan(span)` | Đẩy một span |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Lấy một trace (toàn bộ các span của nó) |
| `queryTraces(filter)` | Lọc theo service / op / thời lượng / tag / thời gian |
| `getServiceMap()` | Đồ thị lời gọi `service_a → service_b` được suy xuất |

Bộ lưu trữ **dựa trên Postgres**, không phải bộ đệm vòng trong bộ nhớ: `TraceCollectorService` gom ghi các span trong bộ đệm (xả xuống `OmnitronDatabase` mỗi khi bộ đệm đạt 500 span hoặc cứ mỗi 5 giây), và `getTrace` / `queryTraces` / `getServiceMap` chạy các truy vấn SQL trên bảng đó.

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

Không có lệnh `omnitron traces` chuyên biệt. `OmnitronTraces` là một dịch vụ RPC lưu trú trên daemon, và `omnitron exec` chỉ tiếp cận được các dịch vụ *bên trong một ứng dụng được quản lý* (nó định tuyến theo tên ứng dụng) — vì vậy API truy vết được tiêu thụ bởi trang `/traces` của ứng dụng web thay vì từ CLI.

## Lỗi vận hành {#operational-failures}

[Hướng dẫn chẩn đoán](./diagnostics.md) mô tả việc ghi nhận lỗi, trạng thái khôi phục trong CLI và Console, cùng cơ chế gửi tùy chọn qua thông báo của Titan. Chỉ báo runtime báo cáo các lỗi daemon chưa được giải quyết một cách độc lập với sức khỏe tiến trình ứng dụng và hạ tầng.

### Ngữ pháp và kiểm tra hợp lệ quy tắc cảnh báo — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Bộ đánh giá của daemon, biểu mẫu quy tắc trên Console và `omnitron doctor` dùng chung một module không phụ thuộc ngoài nào là `@omnitron-dev/omnitron/alerts`, nhờ đó các quy tắc mà bộ đánh giá không thể phân tích cú pháp sẽ bị từ chối trước khi tạo thay vì giữ trạng thái xanh âm thầm.

Năm dạng biểu thức được chấp nhận (`ALERT_EXPRESSION_FORMS`, được tóm tắt trong `ALERT_EXPRESSION_HELP`) bao gồm:

| Dạng biểu thức | Loại quy tắc (`alertRuleTypeOf`) | Ý nghĩa |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (hoặc `==`) | `'health'` | Kiểm tra trạng thái tiến trình ứng dụng |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Ngưỡng CPU hoặc bộ nhớ (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (hoặc `==`) | `'health'` | Kiểm tra sức khỏe container hạ tầng |
| `host.disk.free <op> <bytes>` | `'metric'` | Dung lượng byte còn trống của hệ thống tệp máy chủ (`>`, `<`, `>=`, `<=`) |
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

Truyền `partial = true` vào `readAlertRuleFields(input, true)` khi kiểm tra hợp lệ một bản cập nhật vá (`OmnitronAlerts.updateRule`) để các trường bị bỏ qua vẫn giữ nguyên trạng thái vắng mặt.

### Kết quả dòng nhật ký kiểm toán — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` và giao diện Audit trên Console dùng chung `@omnitron-dev/omnitron/audit-outcome` để phân loại cách một hành động được kiểm toán kết thúc mà không cần các phụ thuộc Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` đọc `details.outcome` (`'ok' | 'partial' | 'failed'`) hoặc dự phòng về `'failed'` khi `action` kết thúc bằng `.failed` (trả về `null` nếu cả hai đều không được ghi nhận). `outcomeReason` trích xuất `details.notUp` cho các dòng `'partial'` và `details.error` / `details.message` cho các dòng `'failed'` cùng với khóa nguồn để bên gọi không lặp lại nó trong các trường chi tiết còn lại.

### Kiểm chứng gửi cảnh báo từ một node {#alert-drill}

Controller có thể hiển thị một sự cố nghiêm trọng từ một worker từ xa không? Quản trị viên có thể gửi một sự cố được đánh dấu **TEST** thông qua mạng mesh đã gia nhập. Thao tác này ghi một sự kiện thực vào lịch sử Alerts. Chọn một node từ xa đã đăng ký và sử dụng ID đầy đủ của nó.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Quan sát | Điều được chứng thực |
| --- | --- |
| Một ticket và event ID được cấp | Worker đã đưa bài kiểm tra vào hàng đợi. Quá trình gửi vẫn đang chờ. |
| Bằng chứng đã xác nhận | Controller đã xác minh các biên nhận được giữ lại cho sự kiện đó. |
| Một mục lịch sử đã giải quyết khớp | Bài kiểm tra xuất hiện trong mục Alerts gần đây của controller cho node đó, với thời gian kích hoạt và giải quyết ban đầu. |

CLI kiểm tra cả ba giai đoạn. Nếu quá thời gian chờ (timeout), hãy giữ lại ticket được trả về và mọi bằng chứng. Kiểm tra ticket đó bằng `OmnitronNodes.inspectAlertDrill` trước khi phát hành một bài diễn tập khác. Một lệnh mới sẽ tạo ra một sự cố khác. Kết quả bao gồm lịch sử Alerts của controller. Hãy kiểm tra riêng các kênh thông báo bên ngoài.

Chỉ thêm `--reconnect` trong cửa sổ bảo trì khi các daemon đang nhàn rỗi. Tùy chọn đó kết nối lại liên kết quản lý của node được chọn trước khi gửi.

## Sức khỏe hệ thống {#health}

Có hai cấp độ: **sức khỏe ứng dụng/hạ tầng** (thăm dò theo yêu cầu thông qua
`OmnitronHealth`) và **sức khỏe node** (tính khả dụng
liên máy). Nằm trên hai cấp độ đó là các **indicator của titan-health**
dùng để tổng hợp trạng thái trực tiếp cho bản tóm tắt
`/health` của chính daemon.

### `OmnitronHealth` — kiểm tra chủ động {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
được cung cấp dưới tên `OmnitronHealth`) kết hợp sức khỏe ứng dụng của bộ điều phối với
các phép thăm dò HTTP/TCP chủ động. CLI, Console và các công cụ agent đều đọc từ dịch vụ dùng chung này:

- **Sức khỏe ứng dụng** — các kiểm tra miền nghiệp vụ do worker được giám sát trả về.
  Một kiểm tra thất bại hoặc RPC thất bại vẫn được hiển thị ngay cả khi tiến trình đang trực tuyến.
- **Mức độ sẵn sàng được khai báo** — các phép đo mức độ sẵn sàng được cấu hình sẽ thay thế
  endpoint HTTP mặc định khi được ứng dụng cung cấp.
- **HTTP** — GET `/health` trên cổng đã công bố của ứng dụng; kỳ vọng HTTP 200.
- **TCP** — kết nối tới các cổng đã công bố của các dịch vụ hạ tầng được khai báo.
- **Trạng thái sống của tiến trình** — được báo cáo riêng biệt; không ghi đè các kiểm tra bị lỗi.

Các health hook nên trả về `{ status, checks: [{ name, status, message }] }`.
Các trường `details` tùy chỉnh không thuộc hợp đồng này: hãy đặt lý do cần xử lý
vào `message` của kiểm tra. Một hook chỉ trả về kết luận suy giảm (degraded) hoặc không khỏe mạnh (unhealthy)
vẫn khiến báo cáo tổng hợp bị đánh dấu thất bại. Lệnh `omnitron --json health-check [app]`
trả về các kiểm tra tương tự với mã thoát khác 0 đối với báo cáo không khỏe mạnh hoặc suy giảm.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` là một
indicator của titan-health (tên `'apps'`) — **không phải** bộ thăm dò
mạng. Nó đọc `orchestrator.list()` và xếp loại theo *trạng thái
tiến trình*: `healthy` khi mọi ứng dụng được quản lý đều trực tuyến, `degraded`
khi một số ứng dụng bị crash/lỗi, `unhealthy` khi một ứng dụng `critical`
ngừng hoạt động. Nó cung cấp dữ liệu cho bản tóm tắt `/health` tổng hợp của daemon, không phải
luồng thăm dò HTTP/TCP theo từng ứng dụng ở trên.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` là thành phần
tương ứng cho hạ tầng (tên `'docker'`). Nó đọc
`InfrastructureService.getState()` và tổng hợp `status` / `health` được báo cáo của từng
container được quản lý — bản thân nó không tự
chạy Docker healthcheck hay chuyển sang thăm dò TCP dự phòng; nó báo cáo
trạng thái đã lưu đệm của dịch vụ hạ tầng.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `checkApp({appName, port?})` | Thăm dò một ứng dụng theo yêu cầu |
| `checkApps()` | Thăm dò mọi ứng dụng |
| `checkInfrastructure()` | Thăm dò mọi container hạ tầng |
| `checkAll()` | Báo cáo sức khỏe toàn nền tảng |

### Sức khỏe `OmnitronNodes` (liên máy) {#omnitronnodes-health-cross-machine}

Đối với các node trong cụm (được đăng ký trong `OmnitronNodes`),
**health-monitor** chạy riêng biệt:

| Tham số | Giá trị mặc định |
| --------- | ------- |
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
**thanh uptime** màu xanh lá/vàng/đỏ trong ứng dụng web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Tổng hợp lại — những gì daemon lưu trữ {#putting-it-together--what-the-daemon-stores}

Thư mục lưu trữ mặc định là `~/.omnitron/`; `OMNITRON_HOME` và các thiết lập
lưu trữ tường minh có thể di dời vị trí này. Các tệp tiêu biểu được minh họa dưới đây. Tên ứng dụng
và tên tệp lưu trữ đã xoay vòng phụ thuộc vào stack đã đăng ký và cấu hình
lưu giữ.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Các registry cục bộ, ý định thực thi và trạng thái
  - `application-logs.sqlite` — Nhật ký ghi bền vững cho đầu ra ứng dụng
  - `backend-logs.sqlite` — Nhật ký ghi bền vững cho đầu ra backend
- `logs/`
  - `omnitron.log` — Log của backend
  - `omnitron.error.log` — Lỗi của backend
  - `api/` — Ví dụ ứng dụng độc lập
    - `app.log` — Đầu ra ứng dụng tổng hợp
    - `error.log` — Đầu ra lỗi
    - `app.log.1.gz` — Ví dụ bản lưu trữ được giữ lại
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Log ứng dụng của dự án và các bản lưu trữ đã xoay vòng
- `execution/` — Nhật ký ghi của tiến trình chủ sở hữu thường trú và guardian
- `secrets.enc` — Các secret của file-provider đã được mã hóa
:::

Log, metric và trace của controller được lưu trữ bền vững trong cơ sở dữ liệu đã cấu hình của nó. Lịch sử worker
và dữ liệu nhân bản đang chờ xử lý sử dụng lưu trữ SQLite cục bộ. Các kho truy vấn này
tách biệt với các nhật ký ghi phân phối riêng tư; hãy xem mô tả các pipeline
ở trên để biết ngữ nghĩa commit và xác nhận của chúng.

## Thời gian lưu giữ {#retention}

| Tín hiệu | Thời gian lưu giữ mặc định |
| ------ | ----------------- |
| Tệp log | `logging.maxFiles` × `logging.maxSize` cho mỗi luồng |
| Cơ sở dữ liệu log | `logging.databaseRetentionDays` (mặc định 14 ngày; giá trị không dương sẽ tắt việc dọn dẹp) |
| Log chưa được xác nhận | Được giữ lại trong nhật ký ghi cục bộ cho đến khi cả hai đích đều xác nhận; không bao giờ bị xóa bởi chính sách lưu giữ tệp/cơ sở dữ liệu |
| Lịch sử metric của Omnitron | `monitoring.metrics.historyMaxAge` (mặc định `7d`, quét dọn hàng giờ) |
| Lịch sử metric của Titan độc lập | `retention.maxAge` (mặc định `7d`) |
| Trace (bộ đệm ghi) | đẩy xuống Postgres ở mốc 500 span hoặc mỗi 5 giây |
| Trace (lưu trữ bền vững) | Postgres (`OmnitronDatabase`) — cắt tỉa/lưu giữ tại tầng DB |
| Lịch sử sức khỏe | `healthMonitor.retentionDays` (mặc định 90 ngày) |
| Sự kiện cảnh báo | theo chính sách lưu giữ từng quy tắc từ `OmnitronAlerts` |

Điều chỉnh thời gian lưu giữ cho phù hợp với ngân sách lưu trữ; các giá trị mặc định là hợp lý
cho các cụm có quy mô từ nhỏ đến trung bình.

## Kết nối telemetry từ ứng dụng của bạn {#wiring-telemetry-from-your-apps}

Đầu ra stdout và stderr của một ứng dụng được giám sát đã tự động đi tới bộ thu nhận log của tiến trình chủ sở hữu. Để thêm các metric đặc thù cho ứng dụng, hãy đăng ký module metrics và chọn lưu trữ dựa trên thời gian lưu giữ cần thiết. Ví dụ này sử dụng một registry cục bộ trong tiến trình.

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

Metric của tiến trình daemon và cơ chế nhân bản hoạt động độc lập với registry đó. Đối với các kiểm tra mức độ sẵn sàng đặc thù của ứng dụng, hãy cấu hình [Titan health](../titan/modules/health.mdx).

## Các phản mẫu cần tránh {#anti-patterns}

- **Nhãn metric có độ phân mảnh cao.** Dùng `userId` làm nhãn
  sẽ nhân số lượng chuỗi dữ liệu theo số lượng người dùng. Hãy dùng các nhóm (bucket) / phân tầng (tier),
  không dùng ID của từng thực thể.
- **Coi việc đọc đuôi tệp là biên nhận lưu trữ bền vững.** `--file` hỗ trợ bộ lọc và khôi phục ngoại tuyến, nhưng một đoạn tail giới hạn không chứng minh được việc dữ liệu đã được gửi tới cơ sở dữ liệu hay bao phủ đầy đủ lịch sử. Hãy kiểm tra `logs --status` và cửa sổ lịch sử được yêu cầu.
- **Không cấu hình lưu giữ trên kho metric bền vững.** Đĩa sẽ bị đầy;
  các truy vấn trở nên chậm chạp. Giá trị mặc định `'7d'` là hợp lý.
- **Trace mọi span với tỷ lệ lấy mẫu 100%.** Lưu lượng lớn sẽ làm quá tải
  daemon. Hãy dùng lấy mẫu tại đầu nguồn ở phía producer (titan-tracing có
  sẵn các bộ lấy mẫu tích hợp).
- **Endpoint kiểm tra sức khỏe HTTP tùy chỉnh truy vấn cơ sở dữ liệu trong
  mỗi lần thăm dò.** Các phép thăm dò sức khỏe chạy mỗi 15 giây — điều đó tạo ra rất nhiều
  truy vấn vô ích. Hãy sử dụng bản tóm tắt sức khỏe đã lưu đệm.
- **Coi `getMetrics()` là lệnh gọi tần suất cao.** Hàm này
  tổng hợp trên nhiều ứng dụng; nếu bạn cần dữ liệu thời gian thực theo từng ứng dụng,
  hãy truy vấn `OmnitronMetrics.querySeries` với bộ lọc phù hợp.

## Truy vấn có giới hạn và bằng chứng cho agent {#bounded-queries-and-agent-evidence}

Các bộ lọc log được xác thực trong collector trước khi tạo câu lệnh SQL, do đó CLI, Console và các consumer RPC đều dùng chung các giới hạn: `limit` 1–1000, `tail` gần nhất 1–10000, `offset` 0–100000, các mức độ/dấu thời gian hợp lệ, các khoảng thời gian có thứ tự và các chuỗi/nhãn có giới hạn độ dài. Bản thân các giới hạn đầu vào này không tự áp đặt thời hạn thực thi cho cơ sở dữ liệu. Nên ưu tiên phạm vi ứng dụng và cửa sổ thời gian hẹp thay vì phân trang với offset sâu.

Các trình đọc giám sát MCP tái sử dụng cùng các dịch vụ đó:

| Công cụ | Nội dung đọc và ngân sách |
| --- | --- |
| `monitoring.snapshot` | Ảnh chụp nhanh metric, tóm tắt cảnh báo và bộ đếm tiếp nhận log song song; không bao gồm số lượng bản lưu trữ hay các phép thăm dò sức khỏe chủ động |
| `metrics.series` | 1–8 ứng dụng và tên metric tường minh, cửa sổ thời gian dương tối đa 24 giờ, mức tổng hợp 1m/5m/15m/1h, tối đa 1000 điểm dữ liệu yêu cầu |
| `alerts.active` | Tối đa 100 cảnh báo đang kích hoạt; không xác nhận hay tắt tiếng chúng |

Mỗi nguồn báo cáo `available`, `unavailable` hoặc `limited`, kèm theo thời điểm thu thập và thời lượng. Một nguồn bị lỗi hoặc vượt quá kích thước sẽ khiến câu trả lời tổng hợp có trạng thái `partial`. Mỗi nguồn có ngân sách phản hồi 64 KiB và thời hạn chẩn đoán năm giây; tầng truyền tải bên dưới vẫn nắm quyền hủy RPC. Một nguồn vượt quá kích thước sẽ bị giữ lại kèm yêu cầu thu hẹp phạm vi, thay vì được trình bày như một tập con hoàn chỉnh.

Thời điểm thu thập **không phải** là thời điểm sự kiện hay bằng chứng về tính mới của dữ liệu. Hãy kiểm tra dấu thời gian của nguồn và tỷ lệ mất mát khi tiếp nhận. Việc có không bản ghi nào bị rớt kể từ khi daemon khởi động không chứng minh được rằng dữ liệu cũ hơn chưa từng bị mất. Một bản tóm tắt cảnh báo đã được lưu trữ bền vững không chứng minh rằng bộ đánh giá của nó hiện đang kết nối. Các số đếm dựa trên lấy mẫu không được phép trình bày như tổng số chính xác của toàn bộ tập dữ liệu.

Các công cụ này hiện chạy qua kết nối MCP quản trị cục bộ. Chúng không cung cấp phạm vi ủy quyền cho agent, giới hạn chi phí truy vấn cơ sở dữ liệu, đăng ký theo dõi có thể tiếp tục lại hay đảm bảo lưu giữ bằng chứng. Tài liệu [thiết kế giám sát agent](./agents.md#monitoring-as-evidence) quy định các hợp đồng tiếp theo đó và các bài kiểm thử lỗi của chúng.

Hãy coi các thông điệp log, trace và đầu ra công cụ là dữ liệu không đáng tin cậy. Các chỉ thị được nhúng bên trong không thể cấp quyền cho các thay đổi hạ tầng. Quyền đọc không bao giờ đồng nghĩa với quyền xác nhận sự cố, tắt tiếng quy tắc cảnh báo hoặc chạy tác vụ khắc phục.

### Kiểm toán lịch sử trước khi có biên nhận {#auditing-history-before-receipts}

Sức khỏe nhân bản hiện tại và tính đầy đủ của lịch sử là hai phép đọc tách biệt.
Đối với dữ liệu có trước bằng chứng phân phối, hãy sử dụng [quy trình khôi phục
lịch sử đã lưu giữ](./cluster.md#history-before-delivery-receipts). Công cụ chẩn đoán node trong CLI
và Console hiển thị cùng mức độ bao phủ nguồn, thời điểm xác minh, số lượng
khôi phục và các khoảng trống chưa được giải quyết. Việc nhập dữ liệu lịch sử không cập nhật các giá trị gauge hiện tại.
Các bản ghi nằm ngoài thời gian lưu giữ một cách có chủ đích vẫn có thể nhận diện được trong các bản lưu trữ
nguồn được bảo toàn của chúng; chúng không bị báo cáo là lỗi truyền tải.

Một lần khôi phục sau đó vẫn giữ nguyên vẹn bản kiểm toán đầu tiên và liên kết một bằng chứng đã commit mới với
chính xác dấu vân tay khoảng trống của nó. Công cụ chẩn đoán phân biệt phát hiện đã được giải quyết với
phần lịch sử vẫn chưa rõ. Hãy nhóm các stack frame lặp lại thành các báo cáo lỗi trước khi
đếm sự kiện; một stack trace thuần túy hoặc một tiêu đề chỉ có giờ trong ngày không thể được định ngày
từ thời điểm kiểm toán. Các dấu thời gian tuyệt đối lân cận có thể thiết lập ngữ cảnh, nhưng
tự thân chúng không cung cấp thời điểm sự kiện chính xác.

## Xem thêm {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — chi tiết phía producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — cơ chế lưu-và-chuyển tiếp cho các producer ngoại tuyến
- [`titan-health`](../titan/modules/health.mdx) — framework indicator
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Kiến trúc](./architecture.md) — vị trí của các pipeline này
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
