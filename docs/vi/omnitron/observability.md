---
sidebar_position: 10
id: "vi/omnitron/observability"
slug: "/vi/docs/omnitron/observability"
title: "Khả năng quan sát"
description: "Cách log, metric, trace và tín hiệu trạng thái hoạt động luân chuyển trong Omnitron."
locale: "vi"
canonicalId: "omnitron/observability"
canonicalSha256: "aa95c78e64c88352"
---

# Khả năng quan sát {#observability}

Các ứng dụng được giám sát có thể phát ra log, metric, trace và tín hiệu trạng thái hoạt động (health) thông qua Titan và Omnitron. Các tín hiệu khả dụng phụ thuộc vào các module của ứng dụng, phần instrumentation và hệ thống lưu trữ đã cấu hình. Một daemon đang chạy không đồng nghĩa với việc instrumentation đã hoàn chỉnh. Cấu hình cơ sở không yêu cầu triển khai riêng Prometheus, Loki hay Tempo.

Trang này mô tả các pipeline đó từ đầu đến cuối để bạn biết cần điều chỉnh thông số nào và kiểm tra nơi lưu trữ nào khi có sự cố xảy ra.

Đã kiểm chứng đối chiếu với `apps/omnitron/src/{observability,monitoring,services}/`.

## Bốn pipeline {#the-four-pipelines}

| Tín hiệu | Thành phần phụ trách | Lưu trữ | Cơ chế truy xuất |
| ------ | ----- | ------- | -------- |
| **Logs** | Thu thập từ Titan PM + `LogManager` + `LogCollectorService` | Nhật ký phân phối SQLite riêng; tệp theo từng ứng dụng; bảng `logs` trên PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrics** | `MetricsBridge`, bộ lưu trữ Titan và `OmnitronSync` | PostgreSQL trên các controller, lịch sử và outbox SQLite trên các worker | CLI và Console truy vấn `OmnitronMetrics` |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), có bộ đệm ghi | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Health** | `OmnitronHealth` (probe ứng dụng/hạ tầng) + bộ giám sát health `OmnitronNodes` (toàn hệ thống) | cửa sổ trượt trong state-store / lịch sử node | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM thiết lập bộ thu thập đầu ra trước khi tiến trình sẵn sàng, bao gồm cả các worker được thay thế bởi một pool. Một trình đọc UTF-8 xử lý từng đường ống (pipe) từ lúc khởi tạo (spawn) cho đến EOF. Một lần khởi tạo thất bại không yêu cầu `WorkerHandle` phải tồn tại trước khi đầu ra đi tới bộ nhớ lưu trữ. Stdout và stderr từ các thực thể tiến trình khác nhau được ghép nối riêng biệt. Cùng một bản ghi chuẩn hóa (canonical record) sẽ cung cấp dữ liệu cho các tệp, cơ sở dữ liệu và quá trình sao chép (replication).

Các tệp phân phối cục bộ là `data/application-logs.sqlite` và `data/backend-logs.sqlite` nằm trong thư mục lưu trữ Omnitron đã cấu hình. Chúng sử dụng SQLite WAL với `synchronous=FULL` và quyền truy cập riêng tư. Các thông điệp đang chờ xử lý và các bản ghi đã hoàn tất vẫn tồn tại qua quá trình thay thế tiến trình. Không áp dụng cơ chế loại bỏ bản ghi cũ nhất trước (oldest-first eviction) đối với các log chưa được xác nhận (unacknowledged). Quá trình phục hồi kiểm tra lần khởi động máy chủ (host boot) và danh tính khởi chạy tiến trình của bên ghi, chứ không chỉ dựa vào PID. Nó định kỳ kiểm tra lại các bản ghi chưa hoàn thành, do đó một backend trước đó bị chết sau khi bàn giao (handoff) sẽ không làm các bản ghi này bị mắc kẹt cho đến lần khởi động lại tiếp theo. Nếu không thể xác minh vòng đời của bên ghi ban đầu, các byte đó vẫn giữ trạng thái chờ kèm theo một chẩn đoán rõ ràng; chúng không bị kết thúc trong khi bên ghi vẫn có thể đang ghép nối chúng. Trên macOS, mọi trình đọc tiến trình đều sử dụng UUID phiên khởi động (boot-session UUID) và dấu thời gian khởi tạo được thu thập rõ ràng theo UTC. Các dấu thời gian cũ (legacy) không lưu giữ múi giờ: cách hiển thị thay đổi hoặc danh tính pha trộn giữa legacy/UTC không chứng minh được rằng bên ghi đã thoát. Các byte chưa hoàn thành của nó vẫn ở trạng thái chờ cho đến khi ghi nhận tiến trình kết thúc ở mức hệ điều hành (native death) hoặc xác minh được sự thay đổi lần khởi động của máy chủ. Nếu bộ thu thập không thể ghi vào nhật ký (journal) của mình, đường ống sẽ bị tạm dừng và khung dữ liệu đó sẽ được thử lại. Hãy giám sát dung lượng lưu trữ khả dụng: áp lực ngược (backpressure) cuối cùng có thể làm tắc nghẽn một ứng dụng nếu nó tiếp tục ghi vào một đường ống đã đầy.

Phản hồi từ cơ sở dữ liệu chỉ được xác nhận sau khi transaction bao quanh nó đã commit. Xác nhận của PostgreSQL yêu cầu `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` và một bảng `logs` có ghi log (logged table). SQLite lưu trữ bền vững yêu cầu chế độ WAL với `FULL`/`EXTRA`, hoặc disk rollback journal với `EXTRA`. Các hàng cục bộ của một nút phụ (slave) và outbox sao chép dùng chung một transaction. Các lần thử lại giữ nguyên ID ban đầu; nội dung xung đột dưới một ID đã tồn tại sẽ được giữ lại và báo cáo, không bao giờ bị ghi đè.

Các lỗi cơ sở dữ liệu và outbox sử dụng trình định dạng chẩn đoán có giới hạn kích thước của Titan, bao gồm cả các lỗi kết nối bên dưới của một `AggregateError` có thông điệp rỗng. Các dạng thông tin xác thực phổ biến đều được ẩn (redacted). Một xác nhận thất bại sẽ từ chối lượt xả dữ liệu (drain) hiện tại và giữ lại chính các bản ghi đó để thử lại sau; nó không lặp lại ngay lập tức trong quá trình xác nhận của owner hoặc khi tắt hệ thống. Trạng thái tiếp nhận (ingestion) trên CLI và Console sử dụng cùng một nguồn đọc và hiển thị riêng biệt các lỗi tiếp nhận, lỗi local-journal và lỗi owner-journal. Một lỗi rỗng do backend phiên bản cũ báo cáo vẫn được coi là một thất bại, kèm theo thông báo rõ ràng rằng thông tin chi tiết không khả dụng.

Quá trình xuất ra tệp (file projection) có cơ chế xác nhận riêng. Trước khi ghi nối thêm (append), journal ghi lại danh tính tệp và vị trí offset ban đầu. Sau một sự cố sập tiến trình, các byte hoàn chỉnh khớp nhau chỉ được chấp nhận một lần; một lần ghi nối thêm dở dang đã được chứng minh sẽ được phát lại từ vị trí offset đó. Các byte không liên quan hoặc đã bị thay thế sẽ tạo ra chẩn đoán và được giữ nguyên vẹn. Việc xoay vòng (rotation) và nén tệp được tuần tự hóa cùng với các thao tác ghi nối thêm. Chính sách lưu giữ tệp có thể xóa các bản lưu trữ lịch sử đã được xác nhận theo `maxSize`/`maxFiles`; nó không loại bỏ các bản ghi đang chờ phân phối.

### Thời gian và thông điệp nhiều dòng {#time-and-multiline-messages}

- Một thông điệp có cấu trúc giữ nguyên dấu thời gian được cung cấp. PostgreSQL lưu trữ đến đơn vị micro giây; dấu thời gian gốc cũng được lưu giữ trong metadata thu thập. Việc sắp xếp thứ tự không bao giờ tự tạo ra phần thập phân của giây. Thứ tự thu thập (capture sequence) và các ID ổn định tách biệt với thời gian sự kiện.
- Các thông điệp phi cấu trúc mang thời gian đọc lần đầu từ đường ống của tiến trình cha. Đó là thời gian thu thập, không phải bằng chứng về thời điểm tiến trình con tạo ra văn bản. Chi tiết bản ghi xác định rõ loại thời gian là `reported`, `captured`, `inferred` hoặc loại cũ `observed`.
- Các dòng JSON xác định ranh giới tường minh. Các dòng tiếp nối thụt lề và stderr phi cấu trúc liên tiếp được ghép nối theo từng tiến trình/luồng cho đến ranh giới có cấu trúc tiếp theo hoặc sau 100 ms không có dữ liệu. Đầu ra văn bản thuần túy tùy ý không có giao thức ranh giới thông điệp phổ quát; hãy sử dụng JSON có cấu trúc phân tách bằng ký tự xuống dòng để có ranh giới chính xác do ứng dụng định nghĩa.
- Một bản ghi nhiều dòng đang chờ xử lý được ghi vào journal trước khi được coi là đã tiếp nhận. Nếu owner bị gián đoạn, các byte đó vẫn có thể khôi phục được. Các dòng vật lý vượt quá 256 KiB sử dụng các phân mảnh liên kết (linked fragments); các bản ghi nhiều dòng quá kích thước giữ lại một tham chiếu tiếp nối (continuation reference). Ranh giới phân mảnh là metadata tường minh, chứ không phải văn bản bị loại bỏ.
- Các tiêu đề định dạng đẹp (pretty header) chỉ có giờ trong ngày đòi hỏi phải suy luận ngày. Đầu ra lịch sử không có ngày vẫn mang tính không chắc chắn; trình triển khai này không tự bịa ra dấu thời gian hồi tố cho các tệp cũ.

### Tệp tin và lỗi khởi động {#files-and-startup-failures}

Các ứng dụng độc lập ghi vào `logs/{app}/app.log`; các ứng dụng thuộc dự án ghi vào `projects/{project}/{stack}/logs/{app}/app.log`. Các bản ghi mức error và fatal cũng được ghi vào `error.log`. Các tệp JSON bao gồm metadata thu thập `_omnitron`. Tiến trình nền (daemon) ghi vào `logs/omnitron.log`. Các giá trị mặc định vẫn là `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; việc ghi đè cấu hình cho từng ứng dụng sử dụng `observability.logging`.

Các bộ bảo vệ điểm vào gốc (native entry guards) bao phủ quá trình import và khởi tạo trước khi Titan sẵn sàng. Chúng báo cáo đồng bộ một lỗi có cấu trúc kèm thời gian UTC, ID, thành phần và stack trace ra stderr, đồng thời lưu giữ một tệp nguồn riêng tư tại `$OMNITRON_HOME/data/startup-failures`. Backend hoạt động tiếp theo sẽ nhập các tệp đó thông qua journal bền vững của nó với một điểm kiểm tra nhập dữ liệu nguyên tử (atomic import checkpoint). Việc khởi động lại nhiều lần không làm trùng lặp bản ghi. Hãy giữ lại các tệp nguồn này làm bằng chứng; một lỗi lưu trữ vẫn có thể khiến stderr trở thành đích đến khả dụng cuối cùng.

Vùng đệm đuôi trong bộ nhớ (in-memory tail) là một khung nhìn tiện lợi có giới hạn kích thước. Lịch sử cơ sở dữ liệu, hàng đợi phân phối bền vững đang chờ xử lý và các tệp đã xoay vòng có thời gian lưu giữ và mức độ khả dụng khác nhau; một cửa sổ dữ liệu trực tiếp đầy không phải là bằng chứng cho thấy không còn bản ghi nào khác tồn tại.

Quá trình xuất ra tệp trong `LogManager.dispose()` có ngân sách thời gian mặc định là năm giây, có thể cấu hình thông qua `LogManagerConfig.shutdownProjectionTimeoutMs`. Một bản ghi đang được xử lý dở sẽ hoàn tất trước khi journal đóng lại; bản ghi tiếp theo sẽ bị hoãn lại khi hết ngân sách thời gian. Cơ chế này giới hạn việc xả hàng tồn đọng, chứ không giới hạn một lời gọi I/O bị treo ở mức hệ điều hành. Các bản ghi bị hoãn và ý định ghi nối thêm (append intent) vẫn nằm trong SQLite và được phát lại sau lần khởi động tiếp theo với cùng ID và offset. Các bên gọi hàm giải phóng (disposal) đồng thời sẽ cùng chờ một tác vụ hoàn tất duy nhất. Điều này ngăn chặn một lượng lớn tệp dẫn xuất tồn đọng giữ vô thời hạn biên nhận tắt máy của owner; nó không loại bỏ hay xác nhận các bản ghi chưa được ghi. Một lời gọi `flush()` tường minh bên ngoài quá trình giải phóng vẫn sẽ chờ quá trình xuất ra tệp hoàn tất.

### Nhật ký của owner và supervisor {#owner-and-supervisor-journals}

Tiến trình execution owner thường trú sở hữu các worker pool ngay cả khi backend bị thay thế. Luồng stdout có cấu trúc của nó bao gồm các lý do thay thế worker (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) và các sự kiện thoát tiến trình. Nếu chỉ giữ lại stderr thì sẽ làm mất các sự kiện này, bao gồm cả các lỗi được phát ra bởi JSON logger.

Các tác vụ launchd được sinh ra giữ lại cả stdout và stderr. Ở chế độ thường trú, owner ghi vào `$OMNITRON_HOME/execution/owner-service.log` và backend guardian ghi vào `$OMNITRON_HOME/execution/supervisor.log` (nằm trong thư mục thực thi đã cấu hình nếu được ghi đè). Việc kết xuất unit theo chương trình có thể thiết lập một `stdoutLog` riêng biệt; nếu không, cả hai luồng sẽ dùng chung `stderrLog`. Các đường dẫn bị loại bỏ (discarded), đường dẫn tương đối hoặc đường dẫn chứa ký tự điều khiển đều bị từ chối. Các systemd unit được sinh ra định tuyến tường minh cả hai luồng vào journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Các nhật ký supervisor gốc này tách biệt với kho lưu trữ log của ứng dụng và chính sách lưu giữ của nó. Hãy áp dụng chính sách lưu giữ journal của máy chủ hoặc xoay vòng tệp cho chúng. Việc chỉnh sửa một unit đã cài đặt không kết nối lại các bộ mô tả tệp (file descriptor) của một tiến trình đang chạy. Hãy rà soát định nghĩa cũ và mới, giữ nguyên cấu hình runtime và cấu hình riêng tư ban đầu, đồng thời lên lịch khởi động lại owner có kiểm soát; thao tác này sẽ khởi động lại các ứng dụng của owner. Việc chỉ bàn giao backend (backend-only handoff) sẽ giữ nguyên cấu hình ghi log của owner. Các bản ghi đã bị loại bỏ bởi một unit cũ hơn không thể khôi phục lại được.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc & trả về các mục log (lưu ý: bộ lọc toàn văn là `search`, không phải `grep`; phân trang bằng `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Trả về `tail` mục cuối cùng (mặc định 100) theo thứ tự thời gian — gọi thăm dò (poll) để theo dõi gần thời gian thực |
| `getLogStats()` | Số lượng lưu trữ chính xác và phạm vi lưu trữ; là một truy vấn phân tích, không phải kiểm tra sức khỏe (health check) thăm dò định kỳ |
| `getIngestionStats()` | Khả năng thu thập, số bản ghi/byte đang chờ xử lý bền vững, lỗi của owner, lần commit DB được xác nhận gần nhất và lỗi ghi gần nhất; chi phí thấp khi gọi thăm dò |

`streamLogs` là một lời gọi "các mục gần đây" thân thiện với cơ chế thăm dò (poll) hơn là một đăng ký đẩy (push subscription). `since` bao gồm cả mốc thời gian biên của nó; hãy khử trùng lặp theo ID hàng. Phản hồi bị giới hạn bởi `tail`, vì vậy hãy sử dụng `queryLogs` để kiểm tra toàn bộ cửa sổ lịch sử hoặc các đợt bùng phát lớn hơn phần đuôi trực tiếp.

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

Mục **Logs** trên Console và lệnh `omnitron logs --status` sử dụng cùng một nguồn đọc từ `OmnitronLogs.getIngestionStats()`. Trạng thái này mô tả backend đang kết nối; việc chọn một nút từ xa (remote node) trong bảng log không biến bộ đếm tiếp nhận cục bộ thành bằng chứng từ xa. Hãy kiểm tra thông tin chẩn đoán sao chép nút (node replication diagnostics) cho đường dẫn phân phối từ xa.

`lastCommitAt` là thời điểm commit cơ sở dữ liệu thành công, không phải dấu thời gian của sự kiện mới nhất. `journal.pending` bao gồm các bản ghi đang chờ phân phối, và `journal.assembling` xác định các thông điệp vẫn đang được ghép nối. `ownerPending` là lượng tồn đọng quan sát được của owner. `lastError`, `ownerError` và các lỗi journal giải thích nguyên nhân thất bại; giá trị bằng không ở một backend không khả dụng hoặc phiên bản cũ không bao giờ được dùng thay thế cho bằng chứng. Các bộ đếm mô tả vòng đời của trình thu thập này, chứ không phải bằng chứng rằng dữ liệu lịch sử chưa bao giờ bị mất.

`capture: legacy-owner` có nghĩa rõ ràng là owner đang chạy thiếu giao thức bền vững. Việc chỉ cập nhật backend không thể sửa chữa lỗi cắt bớt dữ liệu cũ, hàng đợi sự kiện không bền vững hoặc thiếu dấu thời gian đường ống của nó. Cập nhật owner đòi hỏi một lần khởi động lại ứng dụng đã được phê duyệt. Không sử dụng một backend cũ (legacy) cùng với một owner mới như một giải pháp khôi phục thầm lặng (silent rollback): hãy khôi phục một cặp owner/backend khớp nhau và giữ nguyên toàn bộ các journal.

Trước khi thay thế một owner cũ, hãy lưu lại chính xác cặp bản phát hành owner/backend, cấu hình giám sát (supervision), danh mục ứng dụng, cấu hình khởi động lại và các bản sao lưu SQLite trực tuyến (online SQLite backups). Chuẩn bị phiên bản ứng viên và bản khôi phục với cùng một bao đóng phụ thuộc (dependency closure). Trước khi dừng các ứng dụng, hãy đọc các khai báo khởi động (bootstrap declarations) của chúng trong các tiến trình cô lập bằng phiên bản ứng viên, tệp thực thi Node thực tế của máy chủ cùng các tham số preload, và thư mục làm việc của daemon. Chỉ kiểm tra import gói thôi sẽ không kiểm thử được quá trình nạp tiến trình con. Các preload của framework phải phân giải được từ runtime đã cài đặt ngay cả khi daemon thay đổi thư mục làm việc; hãy giữ nguyên thư mục mà các định nghĩa ứng dụng nhìn thấy. Xả tải (drain) các ứng dụng một cách êm đẹp, dừng cả hai supervisor, thay thế owner và backend thành một cặp đã được rà soát, sau đó khôi phục danh mục đã lưu và trạng thái theo dõi (watch state). Một lần khởi động lại owner không thể chuyển giao các đường ống và worker thread hiện có; nó cần một khung thời gian bảo trì ứng dụng có kiểm soát ngay cả khi các lần bàn giao backend thông thường diễn ra liền mạch.

Chỉ chấp nhận quá trình chuyển đổi sau khi CLI và Console báo cáo thu thập bền vững, cơ sở dữ liệu có một commit đã được xác nhận, không có lỗi owner/journal và các bản ghi đang chờ đều đã được xác nhận. Hãy xác minh sức khỏe ứng dụng, tiến trình RPC/sao chép và danh tính thử nghiệm bất biến (immutable experiment identities) như các bước kiểm tra độc lập. Chỉ riêng một tiến trình đang chạy là chưa đủ. Quá trình khôi phục (rollback) sẽ phục hồi lại cặp bản phát hành và cấu hình giám sát đã lưu, đồng thời giữ lại toàn bộ dữ liệu hiện tại và các journal phân phối; không khôi phục bản chụp (snapshot) cơ sở dữ liệu cũ đè lên các lượt ghi mới hơn. Các bản ghi lịch sử không có bằng chứng thu thập ban đầu vẫn giữ nguyên hạn chế đó sau khi nâng cấp; dấu thời gian gốc của chúng không thể được tái tạo bằng cách gắn nhãn lại.


Các hàng log rút gọn hiển thị thời gian sự kiện; phần metadata mở rộng bao gồm capture ID, tiến trình, luồng (stream), số thứ tự (sequence), dấu thời gian đầy đủ và cơ sở thời gian (time basis). Đầu ra JSON của CLI cũng bao gồm cùng metadata đó. `LogEntryDto.timestamp` vẫn giữ định dạng mili giây tính từ epoch để đảm bảo tính tương thích; hãy sử dụng metadata để kiểm tra độ chính xác thập phân ban đầu.

## Chỉ số {#metrics}

### Luồng xử lý {#flow}

Daemon thu thập các quan sát tiến trình thông qua Titan. Các mẫu dữ liệu từ worker đi vào lịch sử cục bộ và hộp thư đi sao chép (replication outbox) trong cùng một transaction SQLite. Controller kéo các mục đang chờ xử lý và ghi lịch sử kết quả vào PostgreSQL. CLI và Console cùng đọc chung thông tin chẩn đoán lưu trữ đó. Xem [luồng dữ liệu chỉ số](./architecture.md#data-flow--metrics-aggregation).

### Lưu trữ bền vững và xác nhận chỉ số {#metric-persistence-and-confirmation}

Lịch sử chỉ số của daemon sử dụng các SQL adapter của Titan: PostgreSQL trên các master và SQLite trên các slave daemon đã cập nhật. Các truy vấn lịch sử từ Console, chẩn đoán qua CLI và chỉ báo trạng thái `metrics-storage` đều trỏ đến cùng một kho lưu trữ đó. Không có bảng chỉ số thứ hai dạng chỉ-ghi nào được duy trì.

- Một lệnh thu thập cục bộ sẽ đưa phép đo vào hàng đợi. `flush()` xác nhận rằng bộ lưu trữ được chọn đã hoàn tất các thao tác ghi trong hàng đợi; `recordDurable()` trả về biên nhận commit bền vững hoặc reject nếu thất bại.
- Một slave commit từng chỉ số cùng mục replication outbox tương ứng một cách nguyên tử (atomic). Hàng đợi đang chờ của nó vẫn tồn tại qua quá trình thay thế daemon và kết nối lại cơ sở dữ liệu.
- Một master commit chỉ số đã nhận cùng kết quả `sync_ingested` một cách nguyên tử. Nếu thiếu phản hồi, mục nguồn đó vẫn giữ trạng thái chờ; khi phát lại (replay), hệ thống trả về kết quả hiện có mà không ghi trùng lặp chỉ số.
- Dấu thời gian gốc của mẫu và nhãn source-node được bảo toàn qua quá trình truyền tải. Prometheus registry trực tiếp được cập nhật sau khi commit và không đóng vai trò là cơ sở dữ liệu lịch sử.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Lệnh đầu tiên bao gồm `storage.status` cùng phần tóm tắt/chi tiết giống như hiển thị trên trang Metrics của Console. Nó phân biệt rõ bộ lưu trữ bền vững (persistent), tạm thời (volatile) và không xác định (unknown), số mẫu/byte đang nằm trong hàng đợi, số lượt ghi đã hoàn tất, lỗi, lỗi lưu giữ (retention failures) và các mất mát đã biết. Các bộ đếm thu thập/ghi mô tả instance MetricsService hiện tại, bao gồm cả các lần thử lại đã được xác nhận. Lịch sử được import và các commit sao chép đến đều có bằng chứng riêng; các bộ đếm biên nhận sao chép lưu giữ epoch theo dõi của chúng trên đĩa. Một lời gọi RPC thành công hoặc một hàng đợi trống không thể thay thế cho xác nhận từ cơ sở dữ liệu.

Migration `015_persistent_metrics` tạo bảng `metrics_samples` và các chỉ mục của Titan thông qua vòng đời migration dựa trên Kysera hiện có của Omnitron. Đối với một backend thường trú, hãy chuẩn bị/áp dụng quá trình chuyển đổi schema dạng bổ sung (additive) đã được rà soát trước khi bàn giao; đồng thời giữ lại chính xác runtime và biên nhận rollback của nó. Không chạy down migration để rollback backend. Các bản cập nhật slave sử dụng trình khởi tạo schema SQLite cục bộ. Các ứng dụng không cần phụ thuộc trực tiếp vào Kysera.

Các biên nhận cũ chưa được xác minh được giữ lại làm bằng chứng lịch sử. Việc nâng cấp không thể chứng thực chúng. Lệnh `omnitron --json node reconcile <node>` so sánh payload chỉ số được giữ lại với cơ sở dữ liệu; `--restore` sửa chữa tường minh các mẫu bị thiếu và ghi nhận các bằng chứng commit mới. Các xác nhận ban đầu vẫn giữ nguyên. Console và CLI hiển thị riêng biệt các lần xác minh/khôi phục sau đó; xem [giới hạn đối soát và khôi phục](./cluster.md#reconcile-historical-metric-receipts). Việc cập nhật master cải thiện ngay lập tức cơ chế xác nhận cho các lần gửi mới; producer thăm dò nguồn chỉ chuyển sang outbox nguyên tử sau khi backend của nó được cập nhật.

Các bộ đệm thu thập thông thường có giới hạn dung lượng và mang tính tạm thời trước khi commit. Giá trị mặc định là 50.000 mẫu / 16 MiB; tình trạng tràn bộ đệm sẽ được báo cáo và không bao giờ được ghi nhận là đã lưu bền vững. Lịch sử biểu đồ sử dụng `monitoring.metrics.historyMaxAge` (mặc định `7d`), được truyền cho chính sách lưu giữ của Titan. Ví dụ, `historyMaxAge: '24h'` giữ dữ liệu trong một ngày. Trường số cũ `monitoring.metrics.retention` không kiểm soát lịch sử SQL. Việc cắt tỉa lịch sử biểu đồ và cắt tỉa các mục sao chép đã giao là hai thao tác tách biệt. Xem [hợp đồng chỉ số Titan](../titan/modules/metrics.mdx) để biết về các lời gọi bền vững, thiết lập cơ sở dữ liệu, hạn mức truy vấn và các adapter lưu trữ tùy chọn.

### Phía tạo dữ liệu — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` là cầu nối bên trong daemon đảm nhiệm:

- Lưu trữ `MetricsService` được chia sẻ bởi các dịch vụ của daemon.
- Đẩy các chỉ số nội bộ của daemon (số lượt gọi RPC, sự kiện giám sát ứng dụng, kết quả bộ đối soát hạ tầng) vào bộ lưu trữ theo cùng nhịp độ với các chỉ số phía ứng dụng.
- Tạo các chuỗi `omnitron_*` ở cấp daemon song song với các chuỗi theo từng ứng dụng.

### Chỉ số ứng dụng và sao chép từ worker {#application-metrics-and-worker-replication}

Import `TitanMetricsModule` cho các công cụ đo lường đặc thù của ứng dụng. Một application registry trong bộ nhớ sẽ giữ các mẫu ngay trong tiến trình đó. Hãy cấu hình một adapter lưu trữ bền vững khi ứng dụng cần lịch sử lưu giữ riêng. [Hướng dẫn chỉ số Titan](../titan/modules/metrics.mdx) trình bày chi tiết về việc ghi nhận, truy vấn và đẩy (flush) các mẫu.

Daemon lấy mẫu từ các tiến trình mà nó giám sát. Một worker ghi các mẫu và các mục sao chép trong cùng một transaction SQLite. Controller kéo các mục qua mesh đã xác thực, commit bằng chứng giao nhận và gửi xác nhận về nguồn. Sử dụng `omnitron --json metrics` và công cụ chẩn đoán node để kiểm tra tính bền vững và lượng tồn đọng sao chép. Các nguồn cũ hơn có thể có mức độ bao phủ bằng chứng khác.

### Phía đọc dữ liệu — `OmnitronMetrics` (từ `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon đăng ký lớp facade `OmnitronMetricsRpcService` được bảo vệ theo vai trò phía trên dịch vụ chỉ số của Titan. Webapp và CLI sử dụng chung các hợp đồng này.

Xem [tài liệu titan-metrics](../titan/modules/metrics.mdx) để biết đầy đủ API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` và các thao tác bảo trì bị hạn chế quyền.

### Endpoint thu thập Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` chạy một máy chủ HTTP độc lập nhỏ gọn *song song* với bề mặt RPC, giúp một hệ thống Prometheus có sẵn có thể thu thập dữ liệu trực tiếp từ daemon:

- `GET /metrics` → định dạng văn bản thuần (text/plain) của Prometheus (`metrics.getPrometheusText()`, sau khi làm mới các gauge theo từng ứng dụng).
- `GET /healthz` (và `/health`) → `ok` cho các liveness probe.
- Mọi đường dẫn khác → 404; phương thức không phải GET → 405.

Cổng mặc định là `httpPort + 3` (≈ `9803`); máy chủ mặc định bind vào **`127.0.0.1`** để các bộ đếm tổng hợp không bị lộ ra toàn mạng. Để thu thập từ xa, hãy bind `0.0.0.0` **và** thiết lập bearer token (`authToken`) — khi đó `/metrics` yêu cầu header `Authorization: Bearer <token>` (so sánh theo thời gian hằng số); `/healthz` vẫn mở công khai. Việc bind vào địa chỉ non-loopback mà không có token sẽ ghi lại cảnh báo rõ ràng trong log.

Vì vậy nguyên tắc cơ bản "không cần triển khai Prometheus riêng" vẫn được giữ nguyên — nhưng nếu bạn *có* chạy Prometheus, đây là endpoint để trỏ tới thay vì sử dụng đường đọc RPC.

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

Đây là ảnh chụp chuẩn xác về mức sử dụng tài nguyên của toàn hệ thống — được dùng bởi các ô tổng quan trên trang tổng quan (dashboard).

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Đối với các truy vấn chuỗi thời gian (`OmnitronMetrics.querySeries`), hãy sử dụng webapp — `OmnitronMetrics` là dịch vụ do daemon lưu trữ, do đó không thể truy cập thông qua `omnitron exec` (lệnh vốn nhắm vào các dịch vụ đang chạy bên trong một ứng dụng được quản lý).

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
| `queryTraces(filter)` | Lọc theo service / op / duration / tags / time |
| `getServiceMap()` | Suy xuất đồ thị lời gọi `service_a → service_b` |

Bộ lưu trữ **dựa trên Postgres**, không phải ring buffer trong bộ nhớ: `TraceCollectorService` đệm ghi các span (flush xuống `OmnitronDatabase` mỗi khi bộ đệm đạt 500 span hoặc sau mỗi 5 giây), và `getTrace` / `queryTraces` / `getServiceMap` chạy các truy vấn SQL trên bảng đó.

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

Không có lệnh `omnitron traces` riêng. `OmnitronTraces` là một dịch vụ RPC do daemon lưu trữ, và `omnitron exec` chỉ chạm tới các dịch vụ *bên trong một ứng dụng được quản lý* (nó định tuyến theo tên ứng dụng) — vì vậy API trace được sử dụng bởi trang `/traces` của webapp thay vì từ CLI.

## Lỗi vận hành {#operational-failures}

[Hướng dẫn chẩn đoán](./diagnostics.md) mô tả quá trình ghi nhận lỗi, trạng thái khôi phục trong CLI và Console, cũng như tùy chọn gửi thông báo qua Titan notifications. Chỉ báo runtime báo cáo các lỗi daemon chưa được giải quyết một cách độc lập với trạng thái tiến trình ứng dụng và hạ tầng.

### Xác minh gửi cảnh báo từ một node {#alert-drill}

Controller có thể hiển thị một sự cố nghiêm trọng từ một worker từ xa không? Quản trị viên có thể gửi một sự cố được đánh dấu **TEST** qua mesh đã gia nhập. Thao tác này ghi một sự kiện thực tế vào lịch sử Alerts. Hãy chọn một node từ xa đã đăng ký và sử dụng đầy đủ ID của nó.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Quan sát | Điều được xác nhận |
| --- | --- |
| Một ticket và event ID được cấp | Worker đã đưa bài kiểm tra vào hàng đợi. Quá trình gửi vẫn đang chờ xử lý. |
| Bằng chứng đã xác nhận | Controller đã xác minh các biên nhận được lưu giữ cho sự kiện đó. |
| Một mục lịch sử đã giải quyết tương ứng | Bài kiểm tra xuất hiện trong danh sách Alerts gần đây của controller cho node đó, kèm thời gian kích hoạt và thời gian giải quyết ban đầu. |

CLI kiểm tra cả ba giai đoạn. Nếu quá trình bị quá thời gian chờ (timeout), hãy giữ lại ticket được trả về cùng mọi bằng chứng. Kiểm tra ticket đó bằng `OmnitronNodes.inspectAlertDrill` trước khi phát hành một lần diễn tập mới. Một lệnh mới sẽ tạo ra một sự cố khác. Kết quả này bao phủ lịch sử Alerts của controller. Hãy kiểm tra riêng các kênh thông báo bên ngoài.

Chỉ thêm `--reconnect` trong khung thời gian bảo trì khi các daemon đang nhàn rỗi. Tùy chọn đó sẽ kết nối lại liên kết quản lý của node được chọn trước khi gửi.

## Tình trạng sức khỏe {#health}

Có hai cấp độ: **sức khỏe ứng dụng/hạ tầng** (thăm dò theo yêu cầu thông qua
`OmnitronHealth`) và **sức khỏe nút mạng** (tính khả dụng liên máy). Phía trên
hai cấp độ đó là các **chỉ báo titan-health** giúp tổng hợp trạng thái trực tiếp
cho bản tóm tắt `/health` của chính daemon.

### `OmnitronHealth` — thăm dò chủ động {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
được cung cấp dưới tên `OmnitronHealth`) kết hợp tình trạng sức khỏe ứng dụng từ
orchestrator với các phép thăm dò HTTP/TCP chủ động. CLI, Console và các công cụ
agent đều đọc từ dịch vụ dùng chung này:

- **Sức khỏe ứng dụng** — các kiểm tra miền nghiệp vụ do worker được giám sát
  trả về. Một kiểm tra thất bại hoặc lời gọi RPC thất bại vẫn hiển thị ngay cả
  khi tiến trình đang trực tuyến.
- **Trạng thái sẵn sàng được khai báo** — các phép đo mức độ sẵn sàng đã cấu
  hình sẽ thay thế cho endpoint HTTP mặc định khi được ứng dụng cung cấp.
- **HTTP** — gửi GET `/health` tới cổng công khai của ứng dụng; kỳ vọng mã HTTP 200.
- **TCP** — kết nối tới các cổng công khai của những dịch vụ hạ tầng đã khai báo.
- **Tính khả dụng của tiến trình** — được báo cáo riêng biệt; không ghi đè lên
  các kiểm tra bị thất bại.

Các health hook cần trả về `{ status, checks: [{ name, status, message }] }`.
Các trường `details` tùy chỉnh không thuộc hợp đồng này: hãy đặt lý do có thể
hành động vào trường `message` của kiểm tra. Một hook chỉ trả về kết luận
suy giảm hoặc không khỏe mạnh vẫn khiến báo cáo tổng hợp bị đánh dấu thất bại.
`omnitron --json health-check [app]` trả về các kiểm tra tương tự kèm mã thoát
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
`orchestrator.list()` và xếp loại theo *trạng thái tiến trình*: `healthy` khi
tất cả ứng dụng được quản lý đều trực tuyến, `degraded` khi một số bị sập/gặp
lỗi, `unhealthy` khi một ứng dụng `critical` ngừng hoạt động. Chỉ báo này cung
cấp dữ liệu cho bản tóm tắt `/health` tổng hợp của daemon, không phải luồng
thăm dò HTTP/TCP cho từng ứng dụng ở trên.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` là thành phần tương
ứng cho hạ tầng (tên `'docker'`). Nó đọc `InfrastructureService.getState()` và
tổng hợp `status` / `health` được báo cáo của từng container được quản lý — bản
thân nó không tự chạy healthcheck của Docker hay chuyển sang thăm dò TCP; nó chỉ
báo cáo trạng thái đã lưu đệm của dịch vụ hạ tầng.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `checkApp({appName, port?})` | Thăm dò một ứng dụng theo yêu cầu |
| `checkApps()` | Thăm dò toàn bộ ứng dụng |
| `checkInfrastructure()` | Thăm dò toàn bộ container hạ tầng |
| `checkAll()` | Báo cáo sức khỏe toàn nền tảng |

### Tình trạng sức khỏe `OmnitronNodes` (liên máy) {#omnitronnodes-health-cross-machine}

Đối với các nút trong đội máy (được đăng ký trong `OmnitronNodes`),
**health-monitor** chạy tách biệt:

| Tham số | Mặc định |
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

Lịch sử của từng nút được lưu trữ trong 90 ngày và hiển thị dưới dạng các
**thanh uptime** màu xanh lá/vàng/đỏ trên ứng dụng web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Tổng hợp lại — những gì daemon lưu trữ {#putting-it-together--what-the-daemon-stores}

Thư mục lưu trữ mặc định là `~/.omnitron/`; biến `OMNITRON_HOME` và các thiết
lập lưu trữ tường minh có thể chuyển vị trí của thư mục này. Một số tệp tiêu
biểu được trình bày bên dưới. Tên ứng dụng và tên tệp lưu trữ xoay vòng phụ
thuộc vào stack đã đăng ký và cấu hình lưu giữ.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Các registry cục bộ, ý định thực thi và trạng thái
  - `application-logs.sqlite` — Nhật ký đầu ra bền vững của ứng dụng
  - `backend-logs.sqlite` — Nhật ký đầu ra bền vững của backend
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
- `execution/` — Nhật ký của execution owner thường trú và guardian
- `secrets.enc` — Các secret được mã hóa của file-provider
:::

Nhật ký, chỉ số và trace của controller được lưu trữ bền vững trong cơ sở dữ
liệu đã cấu hình của nó. Lịch sử worker và dữ liệu nhân bản đang chờ sử dụng
lưu trữ SQLite cục bộ. Các kho truy vấn này tách biệt với các nhật ký truyền
tải nội bộ; xem mô tả pipeline ở trên để biết ngữ nghĩa commit và xác nhận.

## Lưu giữ dữ liệu {#retention}

| Tín hiệu | Mặc định lưu giữ |
| ------ | ----------------- |
| Tệp nhật ký | `logging.maxFiles` × `logging.maxSize` cho mỗi luồng |
| Cơ sở dữ liệu nhật ký | `logging.databaseRetentionDays` (mặc định 14 ngày; giá trị không dương sẽ tắt việc dọn dẹp) |
| Nhật ký chưa được xác nhận | Được giữ lại trong nhật ký cục bộ cho đến khi cả hai đích đều xác nhận; không bao giờ bị xóa bởi chính sách lưu giữ tệp hoặc cơ sở dữ liệu |
| Lịch sử chỉ số Omnitron | `monitoring.metrics.historyMaxAge` (mặc định `7d`, quét dọn hàng giờ) |
| Lịch sử chỉ số Titan độc lập | `retention.maxAge` (mặc định `7d`) |
| Trace (bộ đệm ghi) | đẩy xuống Postgres ở ngưỡng 500 span hoặc mỗi 5 giây |
| Trace (lưu trữ bền vững) | Postgres (`OmnitronDatabase`) — cắt tỉa/lưu giữ tại tầng DB |
| Lịch sử sức khỏe | `healthMonitor.retentionDays` (mặc định 90 ngày) |
| Sự kiện cảnh báo | theo cấu hình lưu giữ từng quy tắc của `OmnitronAlerts` |

Hãy điều chỉnh thời gian lưu giữ sao cho phù hợp với ngân sách lưu trữ; các giá
trị mặc định đã hợp lý cho đội máy quy mô vừa và nhỏ.

## Kết nối telemetry từ ứng dụng của bạn {#wiring-telemetry-from-your-apps}

Luồng stdout và stderr của một ứng dụng được giám sát đã được chuyển sẵn tới bộ
thu nhật ký của owner. Để bổ sung các chỉ số đặc thù cho ứng dụng, hãy đăng ký
module chỉ số và chọn phương thức lưu trữ dựa trên thời gian lưu giữ yêu cầu.
Ví dụ này sử dụng một registry cục bộ trong tiến trình.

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

Các chỉ số tiến trình của daemon và quá trình nhân bản hoạt động độc lập với
registry đó. Đối với các kiểm tra mức độ sẵn sàng riêng của ứng dụng, hãy cấu
hình [sức khỏe Titan](../titan/modules/health.mdx).

## Các anti-pattern cần tránh {#anti-patterns}

- **Nhãn chỉ số có độ phân mảnh cao (high-cardinality).** Dùng `userId` làm nhãn
  sẽ nhân số lượng chuỗi dữ liệu lên theo số lượng người dùng. Hãy dùng các nhóm
  (buckets) hoặc phân tầng (tiers), không dùng ID của từng thực thể.
- **Coi phần đuôi tệp là biên nhận lưu trữ bền vững.** `--file` hỗ trợ lọc và
  khôi phục ngoại tuyến, nhưng một phần đuôi giới hạn không chứng minh được dữ
  liệu đã gửi tới cơ sở dữ liệu hay bao phủ toàn bộ lịch sử. Hãy kiểm tra
  `logs --status` và cửa sổ lịch sử được yêu cầu.
- **Không cấu hình lưu giữ trên kho chỉ số bền vững.** Đĩa sẽ bị đầy; truy vấn
  trở nên chậm chạp. Giá trị mặc định `'7d'` là hợp lý.
- **Truy vết mọi span với tỷ lệ lấy mẫu 100%.** Lưu lượng lớn sẽ làm quá tải
  daemon. Hãy sử dụng head sampling ở phía producer (titan-tracing đã tích hợp
  sẵn các bộ lấy mẫu).
- **Endpoint kiểm tra sức khỏe HTTP tùy chỉnh truy vấn cơ sở dữ liệu ở mỗi lần
  thăm dò.** Các phép thăm dò sức khỏe chạy mỗi 15 giây — điều đó tạo ra rất
  nhiều truy vấn vô ích. Hãy dùng bản tóm tắt sức khỏe đã lưu đệm.
- **Coi `getMetrics()` là lệnh gọi tần suất cao.** Lệnh này tổng hợp dữ liệu
  trên toàn bộ các ứng dụng; nếu bạn cần dữ liệu thời gian thực theo từng ứng
  dụng, hãy truy vấn `OmnitronMetrics.querySeries` với bộ lọc phù hợp.

## Truy vấn giới hạn và bằng chứng cho agent {#bounded-queries-and-agent-evidence}

Các bộ lọc nhật ký được xác thực tại collector trước khi dựng câu lệnh SQL, vì
vậy các thành phần tiêu thụ như CLI, Console và RPC đều dùng chung giới hạn:
`limit` 1–1000, `tail` gần đây 1–10000, `offset` 0–100000, mức độ/dấu thời
gian hợp lệ, khoảng thời gian đúng thứ tự và chuỗi/nhãn có giới hạn độ dài.
Bản thân các giới hạn đầu vào này không áp đặt thời hạn thực thi ở mức cơ sở dữ
liệu. Hãy ưu tiên thu hẹp phạm vi ứng dụng và cửa sổ thời gian thay vì phân
trang với offset sâu.

Các trình đọc giám sát MCP tái sử dụng cùng các dịch vụ đó:

| Công cụ | Dữ liệu đọc và ngân sách |
| --- | --- |
| `monitoring.snapshot` | Ảnh chụp chỉ số, tóm tắt cảnh báo và bộ đếm tiếp nhận nhật ký chạy song song; không bao gồm số lượng bản lưu trữ hoặc phép thăm dò sức khỏe chủ động |
| `metrics.series` | 1–8 ứng dụng và tên chỉ số tường minh, cửa sổ thời gian dương tối đa 24 giờ, mức tổng hợp 1m/5m/15m/1h, tối đa 1000 điểm dữ liệu yêu cầu |
| `alerts.active` | Tối đa 100 cảnh báo đang kích hoạt; không xác nhận hay tắt tiếng chúng |

Mỗi nguồn đều báo cáo trạng thái `available`, `unavailable` hoặc `limited`,
kèm theo thời điểm thu thập và thời lượng thực hiện. Một nguồn bị lỗi hoặc vượt
quá kích thước sẽ khiến kết quả tổng hợp mang trạng thái `partial`. Mỗi nguồn có
ngân sách phản hồi 64 KiB và thời hạn chẩn đoán 5 giây; tầng truyền tải bên dưới
vẫn nắm quyền hủy RPC. Một nguồn vượt quá kích thước sẽ bị giữ lại kèm yêu cầu
thu hẹp phạm vi, thay vì hiển thị như một tập con hoàn chỉnh.

Thời điểm thu thập **không phải** thời điểm xảy ra sự kiện hay bằng chứng về độ
mới của dữ liệu. Hãy kiểm tra dấu thời gian của nguồn và mức độ thất thoát khi
tiếp nhận. Việc có 0 bản ghi bị rớt kể từ khi daemon khởi động không chứng minh
rằng dữ liệu cũ hơn chưa từng bị mất. Một bản tóm tắt cảnh báo được lưu bền
vững không chứng minh rằng bộ đánh giá của nó hiện đang kết nối. Các số đếm lấy
mẫu không được phép trình bày như tổng số chính xác của toàn bộ tập dữ liệu.

Các công cụ này hiện chạy qua kết nối MCP quản trị cục bộ. Chúng chưa cung cấp
phạm vi ủy quyền cho agent, chi phí truy vấn cơ sở dữ liệu có giới hạn, đăng ký
có thể nối lại hoặc cam kết lưu giữ bằng chứng. Tài liệu
[thiết kế giám sát agent](./agents.md#monitoring-as-evidence) quy định các hợp
đồng tiếp theo đó cùng các bài kiểm thử lỗi tương ứng.

Hãy coi thông điệp nhật ký, trace và đầu ra của công cụ là dữ liệu không đáng
tin cậy. Các chỉ dẫn được nhúng bên trong không thể cấp quyền thực hiện thay đổi
hạ tầng. Quyền đọc không bao giờ đồng nghĩa với quyền xác nhận sự cố, tắt tiếng
một quy tắc hay chạy thao tác khắc phục.

### Kiểm toán lịch sử trước biên nhận {#auditing-history-before-receipts}

Tình trạng nhân bản hiện tại và tính đầy đủ của dữ liệu lịch sử là hai chỉ số
tách biệt. Đối với dữ liệu có trước khi có bằng chứng truyền tải, hãy sử dụng
[quy trình khôi phục lịch sử lưu giữ](./cluster.md#history-before-delivery-receipts).
Công cụ chẩn đoán nút trong CLI và Console hiển thị cùng thông tin về độ bao phủ
nguồn, thời điểm xác minh, số lượng bản ghi khôi phục và các khoảng trống chưa
được giải quyết. Việc nhập dữ liệu lịch sử không cập nhật các chỉ số gauge hiện
tại. Các bản ghi chủ động nằm ngoài thời hạn lưu giữ vẫn có thể nhận diện được
trong các bản lưu trữ nguồn được bảo tồn; chúng không bị báo cáo là lỗi truyền
tải.

Một lần khôi phục sau đó sẽ giữ nguyên bản kiểm toán đầu tiên và liên kết một
bằng chứng đã commit mới với đúng dấu vân tay khoảng trống của nó. Hệ thống chẩn
đoán phân biệt rõ phát hiện đã được giải quyết với phần lịch sử vẫn chưa rõ. Hãy
gom nhóm các stack frame lặp lại thành báo cáo lỗi trước khi đếm sự kiện; một
stack trace thuần túy hoặc tiêu đề chỉ có giờ trong ngày không thể xác định được
ngày tháng dựa trên thời điểm kiểm toán. Các dấu thời gian tuyệt đối lân cận có
thể giúp thiết lập ngữ cảnh, nhưng tự thân chúng không cung cấp thời điểm chính
xác của sự kiện.

## Xem thêm {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — chi tiết phía producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — lưu trữ và chuyển tiếp (store-and-forward) cho các producer ngoại tuyến
- [`titan-health`](../titan/modules/health.mdx) — khung chỉ báo sức khỏe
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Kiến trúc](./architecture.md) — vị trí của các pipeline này trong hệ thống
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
