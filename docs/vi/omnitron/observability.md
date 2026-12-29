---
sidebar_position: 10
id: "vi/omnitron/observability"
slug: "/vi/docs/omnitron/observability"
title: "Khả năng quan sát"
description: "Cách logs, metrics, traces và tín hiệu sức khỏe luân chuyển qua Omnitron."
locale: "vi"
canonicalId: "omnitron/observability"
canonicalSha256: "6bce9a59e6581179"
---

# Khả năng quan sát {#observability}

Các ứng dụng được giám sát có thể phát ra logs, metrics, traces và tín hiệu sức khỏe thông qua Titan và Omnitron. Các tín hiệu khả dụng phụ thuộc vào module ứng dụng, cấu hình đo đạc và hệ thống lưu trữ được cấu hình. Việc một daemon đang chạy không đồng nghĩa với việc đã đo đạc đầy đủ. Cấu hình cơ sở không yêu cầu triển khai riêng Prometheus, Loki hay Tempo.

Trang này mô tả các pipeline đó từ đầu đến cuối để bạn biết cần điều chỉnh thông số nào và kiểm tra nơi lưu trữ nào khi có sự cố xảy ra.

Đã được kiểm chứng dựa trên `apps/omnitron/src/{observability,monitoring,services}/`.

## Bốn pipeline {#the-four-pipelines}

| Tín hiệu | Thành phần phụ trách | Lưu trữ | Giao diện truy xuất |
| ------ | ----- | ------- | -------- |
| **Logs** | Thu thập bởi Titan PM + `LogManager` + `LogCollectorService` | Nhật ký giao nhận SQLite riêng; tệp theo từng ứng dụng; bảng `logs` trên PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrics** | `MetricsBridge`, lưu trữ Titan và `OmnitronSync` | PostgreSQL trên controller, lịch sử và outbox SQLite trên worker | CLI và Console truy vấn `OmnitronMetrics` |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), có bộ đệm ghi | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Trạng thái sức khỏe** | `OmnitronHealth` (kiểm tra ứng dụng/hạ tầng) + bộ giám sát sức khỏe `OmnitronNodes` (toàn cụm) | cửa sổ trượt trong state-store / lịch sử node | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Logs {#logs}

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

Titan PM cài đặt cơ chế thu thập đầu ra trước khi tiến trình sẵn sàng, bao gồm cả các worker được thay thế bởi một pool. Một bộ đọc UTF-8 xử lý từng pipe từ lúc khởi tạo cho đến khi kết thúc (EOF). Quá trình khởi tạo thất bại không yêu cầu `WorkerHandle` phải tồn tại trước khi đầu ra đi vào nơi lưu trữ. Stdout và stderr từ các thực thể tiến trình khác nhau được gom tách biệt. Cùng một bản ghi chuẩn hóa sẽ cung cấp dữ liệu cho tệp tin, cơ sở dữ liệu và quá trình sao chép.

Các tệp giao nhận cục bộ là `data/application-logs.sqlite` và `data/backend-logs.sqlite` nằm trong thư mục lưu trữ Omnitron đã cấu hình. Chúng sử dụng SQLite WAL với `synchronous=FULL` và quyền truy cập riêng tư. Các thông điệp đang chờ xử lý và các bản ghi đã hoàn tất vẫn được bảo toàn khi tiến trình bị thay thế. Không có cơ chế loại bỏ bản ghi cũ nhất nào được áp dụng cho các log chưa được xác nhận. Quá trình khôi phục kiểm tra định danh khởi động máy chủ và thời điểm bắt đầu tiến trình của bên ghi, không chỉ dựa vào PID. Nó kiểm tra lại định kỳ các bản ghi chưa hoàn thành, do đó một backend trước đó bị dừng sau khi bàn giao sẽ không làm các bản ghi này bị kẹt lại cho đến lần khởi động lại tiếp theo. Nếu vòng đời của bên ghi ban đầu không thể được xác minh, các byte đó vẫn ở trạng thái chờ kèm theo thông tin chẩn đoán rõ ràng; chúng không bị đóng chốt trong khi bên ghi vẫn có thể đang tiếp tục ghép nối dữ liệu. Trên macOS, tất cả các bộ đọc tiến trình đều sử dụng UUID phiên khởi động và dấu thời gian tạo tiến trình được ghi nhận tường minh theo UTC. Các dấu thời gian cũ không lưu giữ múi giờ: việc thay đổi cách hiển thị hoặc định danh lẫn lộn giữa chuẩn cũ và UTC không chứng minh được rằng bên ghi đã thoát. Các byte chưa hoàn thành của nó vẫn ở trạng thái chờ cho đến khi tiến trình thực sự kết thúc hoặc ghi nhận được sự thay đổi phiên khởi động máy chủ đã xác minh. Nếu bộ thu thập không thể ghi vào nhật ký của mình, pipe sẽ bị tạm dừng và cùng khung dữ liệu đó sẽ được thử lại. Hãy theo dõi dung lượng lưu trữ khả dụng: áp lực ngược (backpressure) cuối cùng có thể làm nghẽn một ứng dụng nếu nó tiếp tục ghi vào một pipe đã đầy.

Phản hồi từ cơ sở dữ liệu chỉ được xác nhận sau khi giao dịch bao bọc nó đã commit. Xác nhận trên PostgreSQL yêu cầu `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` và một bảng `logs` có ghi WAL. SQLite lưu trữ bền vững yêu cầu chế độ WAL với `FULL`/`EXTRA`, hoặc rollback journal trên đĩa với `EXTRA`. Các dòng cục bộ của slave và bảng outbox sao chép dùng chung một giao dịch. Các lần thử lại giữ nguyên ID gốc; nội dung xung đột dưới một ID đã tồn tại sẽ được giữ lại và báo cáo, tuyệt đối không bị ghi đè.

Các lỗi cơ sở dữ liệu và outbox sử dụng bộ định dạng chẩn đoán có giới hạn kích thước của Titan, bao gồm cả các lỗi kết nối bên dưới của một `AggregateError` có thông báo rỗng. Các định dạng thông tin xác thực phổ biến đều được che ẩn. Việc xác nhận thất bại sẽ từ chối lượt xả dữ liệu hiện tại và giữ lại các bản ghi đó để thử lại sau; nó không lặp lại ngay lập tức trong quá trình xác nhận của thành phần sở hữu hoặc lúc tắt hệ thống. Trạng thái tiếp nhận trên CLI và Console sử dụng cùng một nguồn đọc và hiển thị riêng biệt các lỗi tiếp nhận, lỗi nhật ký cục bộ và lỗi nhật ký của thành phần sở hữu. Một lỗi rỗng được báo cáo bởi backend cũ hơn vẫn được coi là một thất bại, kèm theo thông báo rõ ràng rằng thông tin chi tiết của nó không khả dụng.

Việc ghi ra tệp có cơ chế xác nhận riêng. Trước khi ghi nối tiếp, nhật ký lưu lại định danh tệp và vị trí offset ban đầu. Sau một sự cố, các byte hoàn chỉnh khớp nhau chỉ được chấp nhận một lần; phần ghi nối tiếp dở dang đã được xác minh sẽ được phát lại từ vị trí offset đó. Các byte không liên quan hoặc đã bị thay thế sẽ tạo ra một cảnh báo chẩn đoán và được giữ nguyên vẹn. Quá trình xoay vòng và nén tệp được tuần tự hóa cùng với các thao tác ghi nối tiếp. Chính sách lưu giữ tệp có thể xóa các tệp lưu trữ lịch sử đã được xác nhận theo `maxSize`/`maxFiles`; nó không xóa các bản ghi đang chờ giao nhận.

### Thời gian và thông điệp nhiều dòng {#time-and-multiline-messages}

- Một thông điệp có cấu trúc giữ nguyên dấu thời gian được cung cấp. PostgreSQL lưu trữ đến đơn vị micro giây; dấu thời gian gốc cũng được lưu giữ trong metadata thu thập. Việc sắp xếp thứ tự không bao giờ tự tạo ra phần thập phân của giây. Thứ tự thu thập và các ID ổn định tách biệt với thời gian xảy ra sự kiện.
- Các thông điệp phi cấu trúc mang dấu thời gian lần đầu tiến trình cha đọc từ pipe. Đó là thời gian thu thập, không phải bằng chứng về thời điểm tiến trình con tạo ra văn bản. Chi tiết bản ghi xác định rõ loại thời gian là `reported`, `captured`, `inferred` hoặc `observed` (theo chuẩn cũ).
- Các dòng JSON xác định ranh giới rõ ràng. Các dòng tiếp nối thụt lề và các luồng stderr phi cấu trúc liên tiếp được ghép lại theo từng tiến trình/luồng cho đến ranh giới có cấu trúc tiếp theo hoặc sau 100 ms nhàn rỗi. Đầu ra văn bản thuần túy tùy ý không có giao thức ranh giới thông điệp phổ quát; hãy sử dụng JSON có cấu trúc phân tách bằng ký tự xuống dòng để có ranh giới chính xác do ứng dụng định nghĩa.
- Một bản ghi nhiều dòng đang chờ xử lý được ghi vào nhật ký trước khi được coi là đã chấp nhận. Nếu thành phần sở hữu bị gián đoạn, các byte đó vẫn có thể khôi phục được. Các dòng vật lý vượt quá 256 KiB sử dụng các phân đoạn liên kết; các bản ghi nhiều dòng quá kích thước giữ lại một tham chiếu tiếp nối. Ranh giới phân đoạn là metadata tường minh, chứ không phải văn bản bị loại bỏ.
- Các phần đầu định dạng đẹp chỉ có giờ trong ngày đòi hỏi phải suy luận ngày. Đầu ra lịch sử không có ngày tháng vẫn giữ nguyên tính không chắc chắn; cách triển khai này không tự ý tạo ngược dấu thời gian cho các tệp cũ.

### Tệp log và lỗi khởi động {#files-and-startup-failures}

Các ứng dụng độc lập ghi vào `logs/{app}/app.log`; các ứng dụng thuộc dự án ghi vào `projects/{project}/{stack}/logs/{app}/app.log`. Các bản ghi mức error và fatal cũng được ghi vào `error.log`. Các tệp JSON bao gồm metadata thu thập `_omnitron`. Tiến trình daemon ghi vào `logs/omnitron.log`. Các giá trị mặc định vẫn là `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; việc ghi đè cấu hình cho từng ứng dụng sử dụng `observability.logging`.

Các bộ bảo vệ điểm vào gốc (native entry guards) bao phủ quá trình import và khởi tạo trước khi Titan sẵn sàng. Chúng báo cáo đồng bộ một lỗi có cấu trúc gồm thời gian UTC, ID, thành phần và stack trace ra stderr, đồng thời lưu giữ một tệp nguồn riêng tư trong `$OMNITRON_HOME/data/startup-failures`. Backend hoạt động tiếp theo sẽ nhập các tệp đó thông qua nhật ký bền vững của nó với một điểm kiểm tra nhập dữ liệu nguyên tử. Việc khởi động lại nhiều lần không làm trùng lặp bản ghi. Hãy giữ các tệp nguồn này làm bằng chứng; một lỗi lưu trữ vẫn có thể khiến stderr trở thành đích lưu dấu cuối cùng còn khả dụng.

Vùng xem cuối trong bộ nhớ là một góc nhìn tiện ích có giới hạn kích thước. Lịch sử trong cơ sở dữ liệu, hàng đợi giao nhận bền vững đang chờ xử lý và các tệp đã xoay vòng có thời hạn lưu giữ và mức độ khả dụng khác nhau; một cửa sổ trực tiếp đã đầy không phải là bằng chứng cho thấy không còn bản ghi nào khác tồn tại.

Quá trình ghi ra tệp trong lúc gọi `LogManager.dispose()` có ngân sách thời gian mặc định là 5 giây, có thể cấu hình thông qua `LogManagerConfig.shutdownProjectionTimeoutMs`. Một bản ghi đang được xử lý dở sẽ hoàn tất trước khi nhật ký đóng lại; bản ghi tiếp theo sẽ bị hoãn lại khi hết ngân sách thời gian. Cơ chế này giới hạn việc xả hàng tồn đọng, chứ không giới hạn một lệnh gọi I/O của hệ điều hành đang bị treo. Các bản ghi bị hoãn và ý định ghi nối tiếp vẫn nằm trong SQLite và được phát lại sau lần khởi động tiếp theo với cùng ID và vị trí offset. Các bên gọi hàm dọn dẹp đồng thời sẽ chờ cùng một tiến trình hoàn tất. Điều này ngăn chặn một lượng lớn tệp dẫn xuất tồn đọng giữ vô thời hạn biên nhận tắt máy của thành phần sở hữu; nó không loại bỏ hay xác nhận các bản ghi chưa được ghi. Một lệnh gọi `flush()` tường minh bên ngoài quá trình dọn dẹp vẫn sẽ chờ cho quá trình ghi ra tệp hoàn tất.

### Nhật ký của owner và supervisor {#owner-and-supervisor-journals}

Resident execution owner vẫn nắm quyền sở hữu các worker pool ngay cả khi backend được thay thế. Stdout có cấu trúc của nó bao gồm các lý do thay thế worker (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) và các sự kiện thoát tiến trình. Nếu chỉ giữ lại stderr sẽ làm mất các sự kiện này, bao gồm cả các lỗi do JSON logger phát ra.

Các launchd job được tạo sẽ giữ lại cả stdout và stderr. Ở chế độ resident, owner ghi vào `$OMNITRON_HOME/execution/owner-service.log` và backend guardian ghi vào `$OMNITRON_HOME/execution/supervisor.log` (nằm dưới thư mục thực thi đã cấu hình khi bị ghi đè). Việc kết xuất unit theo chương trình có thể thiết lập `stdoutLog` riêng; nếu không, cả hai luồng sẽ dùng chung `stderrLog`. Các đường dẫn bị loại bỏ, đường dẫn tương đối và đường dẫn chứa ký tự điều khiển đều bị từ chối. Các systemd unit được tạo sẽ định tuyến rõ ràng cả hai luồng vào journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Các supervisor journal gốc này tách biệt với kho lưu trữ log ứng dụng và chính sách lưu giữ của nó. Hãy áp dụng chính sách lưu giữ journal của máy chủ hoặc xoay vòng tệp cho chúng. Việc chỉnh sửa một unit đã cài đặt không kết nối lại các file descriptor của một tiến trình đang chạy. Hãy rà soát định nghĩa cũ và mới, bảo toàn cấu hình runtime gốc và cấu hình riêng tư, đồng thời lên lịch khởi động lại owner có kiểm soát; thao tác này sẽ khởi động lại các ứng dụng của owner. Một quá trình chuyển giao chỉ riêng backend sẽ giữ nguyên cơ chế ghi log của owner. Các bản ghi đã bị loại bỏ bởi một unit cũ hơn không thể được tái tạo lại.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Lọc và trả về các mục log (lưu ý: bộ lọc toàn văn là `search`, không phải `grep`; phân trang bằng `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Trả về `tail` mục gần nhất (mặc định 100) theo thứ tự thời gian — thực hiện poll để theo dõi gần thời gian thực |
| `getLogStats()` | Số lượng lưu trữ chính xác và phạm vi kho lưu trữ; đây là truy vấn phân tích, không phải kiểm tra trạng thái kiểu poll |
| `getIngestionStats()` | Khả năng thu thập, số bản ghi/byte bền vững đang chờ xử lý, lỗi từ owner, lần commit DB được xác nhận gần nhất và lỗi ghi gần nhất; chi phí poll thấp |

`streamLogs` là một lời gọi "các mục gần đây" thân thiện với việc poll thay vì một cơ chế đăng ký đẩy (push subscription). `since` bao gồm cả mốc biên thời gian của nó; hãy khử trùng lặp theo ID hàng. Phản hồi bị giới hạn bởi `tail`, vì vậy hãy dùng `queryLogs` để kiểm tra toàn bộ các khung thời gian lịch sử hoặc các đợt log bùng phát lớn hơn phần tail trực tiếp.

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

Mục **Logs** trên Console và `omnitron logs --status` sử dụng cùng một kết quả đọc từ `OmnitronLogs.getIngestionStats()`. Các tệp stdout/stderr khởi chạy cục bộ cũng có thể được đọc thông qua `OmnitronLogs.readLocalLaunchLogs(...)`. Trạng thái này mô tả backend đang kết nối; việc chọn một node từ xa trong bảng log không biến bộ đếm thu thập cục bộ thành bằng chứng từ xa. Hãy kiểm tra thông tin chẩn đoán nhân bản node cho đường dẫn phân phối từ xa.

`lastCommitAt` là thời điểm commit cơ sở dữ liệu thành công, không phải dấu thời gian của sự kiện mới nhất. `journal.pending` bao gồm các bản ghi đang chờ gửi đi, và `journal.assembling` xác định các thông điệp vẫn đang được ghép nối. `ownerPending` là lượng tồn đọng quan sát được ở owner. `lastError`, `ownerError` và các lỗi journal giải thích nguyên nhân thất bại; giá trị bằng không ở một backend không khả dụng hoặc cũ hơn không bao giờ được dùng thay thế cho bằng chứng. Các bộ đếm mô tả vòng đời của bộ thu thập hiện tại, không phải bằng chứng chứng minh rằng dữ liệu lịch sử chưa từng bị mất.

`capture: legacy-owner` chỉ rõ rằng owner đang chạy thiếu giao thức bền vững. Bản cập nhật chỉ riêng backend không thể khắc phục tình trạng cắt xén cũ, hàng đợi sự kiện dễ mất mát hoặc thiếu dấu thời gian pipe của nó. Việc cập nhật owner đòi hỏi phải khởi động lại ứng dụng đã được phê duyệt. Không sử dụng một backend cũ với một owner mới như một giải pháp rollback âm thầm: hãy khôi phục một cặp owner/backend khớp nhau và giữ nguyên toàn bộ các journal.

Trước khi thay thế một owner cũ, hãy lưu lại chính xác cặp bản phát hành owner/backend, cấu hình giám sát, danh mục ứng dụng, cấu hình khởi động lại và các bản sao lưu SQLite trực tuyến. Chuẩn bị phiên bản ứng viên và bản rollback với cùng một dependency closure. Trước khi dừng các ứng dụng, hãy đọc các khai báo bootstrap của chúng trong các tiến trình cô lập bằng phiên bản ứng viên, tệp thực thi Node và các tham số preload thực tế của máy chủ, cùng thư mục làm việc của daemon. Chỉ kiểm tra import package thôi là không đủ để kiểm thử việc nạp tiến trình con. Các preload của framework phải được phân giải từ runtime đã cài đặt ngay cả khi daemon thay đổi thư mục làm việc; hãy bảo toàn thư mục mà các định nghĩa ứng dụng nhìn thấy.
Rút tải (drain) các ứng dụng một cách êm đẹp, dừng cả hai supervisor, thay thế owner và backend thành một cặp đã được rà soát, sau đó khôi phục danh mục đã lưu và trạng thái theo dõi (watch state). Việc khởi động lại owner không thể chuyển giao các pipe và worker thread hiện có; thao tác này cần một khoảng thời gian bảo trì ứng dụng có kiểm soát ngay cả khi các lần chuyển giao backend thông thường diễn ra liền mạch.

Chỉ chấp nhận quá trình chuyển đổi sau khi CLI và Console báo cáo trạng thái thu thập bền vững, cơ sở dữ liệu đã có một lần commit được xác nhận, không có lỗi owner/journal và các bản ghi đang chờ đã được xác nhận nhận (acknowledged). Hãy xác minh tình trạng hoạt động của ứng dụng, tiến độ RPC/nhân bản và các định danh thí nghiệm bất biến như những bước kiểm tra riêng biệt. Chỉ một tiến trình đang chạy thôi là chưa đủ. Quá trình rollback sẽ khôi phục cặp bản phát hành và cấu hình giám sát đã lưu, giữ lại toàn bộ dữ liệu hiện tại và các journal phân phối; không khôi phục một snapshot cơ sở dữ liệu cũ đè lên các lượt ghi mới hơn. Các bản ghi lịch sử không có bằng chứng thu thập gốc vẫn giữ nguyên hạn chế đó sau khi nâng cấp; dấu thời gian gốc của chúng không thể được tái tạo bằng cách gắn nhãn lại.

Các hàng log thu gọn hiển thị thời gian sự kiện; siêu dữ liệu mở rộng bao gồm ID thu thập, tiến trình, luồng, số thứ tự, dấu thời gian đầy đủ và cơ sở thời gian (time basis). Đầu ra JSON của CLI cũng bao gồm cùng loại siêu dữ liệu này. `LogEntryDto.timestamp` vẫn giữ định dạng mili-giây epoch để đảm bảo khả năng tương thích; hãy sử dụng siêu dữ liệu để kiểm tra độ chính xác phần thập phân gốc.

## Chỉ số {#metrics}

### Luồng xử lý {#flow}

Daemon thu thập các quan sát tiến trình thông qua Titan. Các mẫu từ worker được ghi vào lịch sử cục bộ và outbox nhân bản trong cùng một transaction SQLite. Controller kéo các mục đang chờ xử lý và ghi lịch sử kết quả vào PostgreSQL. CLI và Console cùng đọc một nguồn chẩn đoán lưu trữ giống nhau. Xem [luồng dữ liệu chỉ số](./architecture.md#data-flow--metrics-aggregation).

### Lưu trữ bền vững và xác nhận chỉ số {#metric-persistence-and-confirmation}

Lịch sử chỉ số của daemon sử dụng các bộ điều hợp SQL của Titan: PostgreSQL trên master và
SQLite trên các slave daemon đã cập nhật. Các truy vấn lịch sử trên Console, công cụ chẩn đoán CLI và
chỉ báo tình trạng `metrics-storage` đều tham chiếu đến cùng kho lưu trữ đó. Không có bảng chỉ số
thứ hai dạng chỉ-ghi nào được duy trì.

- Một lệnh gọi thu thập cục bộ sẽ đưa phép đo vào hàng đợi. `flush()` xác nhận rằng
  bộ lưu trữ được chọn đã hoàn tất các thao tác ghi đang chờ; `recordDurable()` trả về một
  biên nhận commit bền vững hoặc từ chối.
- Một slave commit từng chỉ số cùng mục outbox nhân bản của nó một cách nguyên tử.
  Hàng đợi đang chờ của nó vẫn tồn tại qua quá trình thay thế daemon và kết nối lại cơ sở dữ liệu.
- Một master commit chỉ số đã nhận cùng kết quả `sync_ingested` một cách nguyên tử.
  Nếu thiếu phản hồi, mục nguồn đó vẫn giữ trạng thái đang chờ; khi phát lại, hệ thống trả về
  kết quả hiện có mà không ghi trùng chỉ số.
- Dấu thời gian gốc của mẫu và nhãn nút nguồn được giữ nguyên qua quá trình truyền tải.
  Registry Prometheus trực tiếp được cập nhật sau khi commit và không phải là cơ sở dữ liệu lịch sử.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Lệnh đầu tiên bao gồm `storage.status` và cùng phần tóm tắt/chi tiết hiển thị trên
trang Metrics của Console. Cả CLI và Console đều diễn giải `MetricsStorageStatus`
thông qua `metricsStorageReading(status, now?)` từ
`@omnitron-dev/omnitron/metrics-storage-reading`, trả về `{ severity, summary, detail }`.
Hàm này phân biệt bộ lưu trữ bền vững, tạm thời và không xác định,
số mẫu/byte trong hàng đợi, số lần ghi hoàn tất, lỗi, lỗi lưu giữ (bao gồm
các lượt PostgreSQL vacuum/WAL/ngân sách thời gian bị hoãn) và
các mất mát đã biết. Bộ đếm thu thập/ghi mô tả thực thể MetricsService hiện tại, bao gồm
các lần thử lại đã được xác nhận. Lịch sử được nhập và các commit nhân bản gửi đến có
bằng chứng riêng; bộ đếm biên nhận nhân bản lưu giữ epoch theo dõi của chúng trên đĩa.
Một lệnh gọi RPC thành công hoặc hàng đợi trống không thể thay thế cho xác nhận từ cơ sở dữ liệu.

Migration `015_persistent_metrics` tạo bảng `metrics_samples` của Titan và
các chỉ mục thông qua vòng đời migration dựa trên Kysera hiện có của Omnitron. Đối với một
backend thường trú, hãy chuẩn bị/áp dụng chuyển đổi schema bổ sung đã được xem xét trước khi
chuyển giao; giữ lại chính xác runtime và biên nhận rollback của nó. Không chạy down migration
để khôi phục backend. Các bản cập nhật slave sử dụng trình khởi tạo schema SQLite cục bộ.
Các ứng dụng không cần phụ thuộc trực tiếp vào Kysera.

Các biên nhận cũ chưa được xác minh được giữ lại làm bằng chứng lịch sử. Quá trình nâng cấp không thể
chứng thực chúng. `omnitron --json node reconcile <node>` đối chiếu tải trọng chỉ số
được lưu giữ với cơ sở dữ liệu; `--restore` sửa chữa tường minh các mẫu bị thiếu và
ghi nhận bằng chứng commit mới. Các xác nhận ban đầu vẫn giữ nguyên. Console và CLI hiển thị
việc xác minh/khôi phục sau đó một cách riêng biệt; xem [giới hạn đối soát và khôi phục](./cluster.md#reconcile-historical-metric-receipts).
Việc cập nhật master cải thiện ngay lập tức quá trình xác nhận cho các lượt gửi mới;
producer thăm dò ở nguồn chỉ chuyển sang outbox nguyên tử sau khi backend của nó được cập nhật.

Các bộ đệm thu thập thông thường có giới hạn và mang tính tạm thời trước khi commit. Mặc định
là 50.000 mẫu / 16 MiB; tình trạng tràn bộ đệm được báo cáo lại, không bao giờ được ghi nhận là đã lưu bền vững.
Lịch sử biểu đồ sử dụng `monitoring.metrics.historyMaxAge` (mặc định `7d`), được truyền vào
chính sách lưu giữ của Titan. Ví dụ: `historyMaxAge: '24h'` giữ dữ liệu trong một ngày.
Trường số cũ `monitoring.metrics.retention` không điều khiển lịch sử SQL.
Việc dọn dẹp lịch sử biểu đồ và dọn dẹp các mục nhân bản
đã giao là hai thao tác riêng biệt. Xem [hợp đồng chỉ số Titan](../titan/modules/metrics.mdx)
để biết về các lệnh gọi bền vững, thiết lập cơ sở dữ liệu, ngân sách truy vấn và các bộ điều hợp lưu trữ tùy chọn.

### Phía producer — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` là
cầu nối bên trong daemon đảm nhiệm:

- Lưu trữ `MetricsService` dùng chung cho các dịch vụ của daemon.
- Đẩy các chỉ số nội bộ của daemon (số lần gọi RPC, sự kiện giám sát ứng dụng,
  kết quả bộ đối soát hạ tầng) vào bộ lưu trữ theo cùng
  nhịp độ với các chỉ số phía ứng dụng.
- Tạo các chuỗi chỉ số cấp daemon `omnitron_*` song song với các chuỗi
  theo từng ứng dụng.

### Chỉ số ứng dụng và nhân bản worker {#application-metrics-and-worker-replication}

Import `TitanMetricsModule` cho các công cụ đo lường riêng của ứng dụng. Một registry ứng dụng trong bộ nhớ sẽ giữ các mẫu trong tiến trình đó. Hãy cấu hình bộ điều hợp lưu trữ bền vững khi ứng dụng cần lịch sử lưu giữ riêng. [Hướng dẫn chỉ số Titan](../titan/modules/metrics.mdx) trình bày chi tiết cách ghi nhận, truy vấn và xả các mẫu.

Daemon lấy mẫu các tiến trình mà nó giám sát. Một worker ghi các mẫu và các mục nhân bản trong một transaction SQLite. Controller kéo các mục qua mesh đã xác thực, commit bằng chứng giao nhận và xác nhận lại với nguồn. Sử dụng `omnitron --json metrics` và các công cụ chẩn đoán nút để kiểm tra trạng thái lưu trữ bền vững và tồn đọng nhân bản. Các nguồn cũ hơn có thể có mức độ bao phủ bằng chứng khác nhau.

### Phía đọc — `OmnitronMetrics` (từ `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon đăng ký facade `OmnitronMetricsRpcService` được bảo vệ theo vai trò
lên trên dịch vụ chỉ số của Titan. Ứng dụng web và CLI sử dụng cùng các hợp đồng này.

Xem [tài liệu titan-metrics](../titan/modules/metrics.mdx) để biết
đầy đủ API — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` và các thao tác bảo trì bị giới hạn quyền.

### Điểm cuối thu thập Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` chạy một
máy chủ HTTP độc lập nhỏ gọn *song song* với bề mặt RPC, để một
Prometheus sẵn có có thể thu thập trực tiếp từ daemon:

- `GET /metrics` → định dạng text/plain của Prometheus
  (`metrics.getPrometheusText()`, sau khi làm mới các gauge theo từng ứng dụng).
- `GET /healthz` (và `/health`) → `ok` cho các kiểm tra liveness probe.
- Mọi đường dẫn khác → 404; phương thức khác GET → 405.

Cổng mặc định là `httpPort + 3` (≈ `9803`); máy chủ gắn vào
**`127.0.0.1` theo mặc định** để các bộ đếm tổng hợp không bị
phơi bày ra toàn mạng. Để thu thập từ xa, hãy gắn địa chỉ `0.0.0.0` **và**
thiết lập bearer token (`authToken`) — khi đó `/metrics` yêu cầu
`Authorization: Bearer <token>` (được so sánh theo thời gian hằng số);
`/healthz` vẫn giữ trạng thái công khai. Việc gắn địa chỉ không phải loopback mà không có token
sẽ ghi ra một cảnh báo rõ ràng.

Vì vậy nguyên tắc nền tảng "không cần triển khai Prometheus riêng" vẫn được giữ nguyên —
nhưng nếu bạn *có* vận hành Prometheus, đây chính là điểm cuối để trỏ tới,
thay vì dùng đường dẫn đọc RPC.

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

Đây là ảnh chụp nhanh chuẩn mực cho biết "mọi thành phần đang dùng bao nhiêu tài nguyên" — được dùng bởi
các ô tổng quan trên bảng điều khiển.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

Đối với các truy vấn chuỗi thời gian (`OmnitronMetrics.querySeries`), hãy sử dụng
ứng dụng web — `OmnitronMetrics` là dịch vụ được lưu trữ trên daemon, nên
không thể truy cập qua `omnitron exec` (vốn nhắm tới các dịch vụ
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

### RPC `OmnitronTraces` {#omnitrontraces-rpc}

| Phương thức | Tác dụng |
| ------ | ------ |
| `ingestSpan(span)` | Đẩy một span |
| `ingestBatch({spans})` | Đẩy nhiều span |
| `getTrace({traceId})` | Lấy một trace (toàn bộ các span của nó) |
| `queryTraces(filter)` | Lọc theo dịch vụ / thao tác / thời lượng / thẻ / thời gian |
| `getServiceMap()` | Đồ thị gọi dịch vụ `service_a → service_b` được suy xuất |

Bộ lưu trữ được **sao lưu trên Postgres**, không phải bộ đệm vòng trong bộ nhớ:
`TraceCollectorService` đệm ghi các span (xả vào
`OmnitronDatabase` mỗi khi bộ đệm đạt 500 span hoặc cứ mỗi
5 giây), và `getTrace` / `queryTraces` / `getServiceMap` chạy các truy vấn SQL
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

Không có lệnh `omnitron traces` chuyên biệt. `OmnitronTraces` là một
dịch vụ RPC lưu trữ trên daemon, còn `omnitron exec` chỉ tiếp cận được
các dịch vụ *bên trong một ứng dụng được quản lý* (nó định tuyến theo tên ứng dụng) — vì vậy
API truy vết được tiêu thụ bởi trang `/traces` của ứng dụng web thay vì từ CLI.

## Lỗi vận hành {#operational-failures}

[Hướng dẫn chẩn đoán](./diagnostics.md) mô tả việc ghi nhận lỗi, trạng thái khôi phục
trong CLI và Console, cùng tùy chọn gửi cảnh báo qua thông báo Titan.
Chỉ báo runtime báo cáo các lỗi daemon chưa được giải quyết một cách độc lập với
tình trạng tiến trình ứng dụng và hạ tầng.

### Ngữ pháp và xác thực quy tắc cảnh báo — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Bộ đánh giá của daemon, biểu mẫu quy tắc trên Console và `omnitron doctor` dùng chung một
module không có phần phụ thuộc là `@omnitron-dev/omnitron/alerts`, nhờ đó các quy tắc mà
bộ đánh giá không thể phân tích cú pháp sẽ bị từ chối trước khi tạo thay vì
âm thầm hiển thị trạng thái xanh.

Năm dạng biểu thức được chấp nhận (`ALERT_EXPRESSION_FORMS`, được tóm tắt trong
`ALERT_EXPRESSION_HELP`) là:

| Dạng biểu thức | Loại quy tắc (`alertRuleTypeOf`) | Ý nghĩa |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (hoặc `==`) | `'health'` | Kiểm tra trạng thái tiến trình ứng dụng |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Ngưỡng CPU hoặc bộ nhớ (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (hoặc `==`) | `'health'` | Kiểm tra tình trạng container hạ tầng |
| `host.disk.free <op> <bytes>` | `'metric'` | Dung lượng byte còn trống trên hệ thống tệp máy chủ (`>`, `<`, `>=`, `<=`) |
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

Truyền `partial = true` vào `readAlertRuleFields(input, true)` khi xác thực một
bản cập nhật vá (`OmnitronAlerts.updateRule`) để các trường bị bỏ qua vẫn giữ trạng thái vắng mặt.
`@omnitron-dev/omnitron/alerts` cũng export `ALERT_QUERY_LIMIT`, giới hạn
dùng chung cho các truy vấn danh sách cảnh báo trên cả daemon và Console. Các thao tác cập nhật
và xóa quy tắc chấp nhận tham số tùy chọn `expectedRevision` (`AlertRuleTarget`) để ngăn chặn
chỉnh sửa đồng thời, trong khi `getActiveAlerts({ inboxFor })` và
`markNotificationsRead({ inboxFor, ids })` đồng bộ hóa biên nhận đã đọc riêng tư.

### Kết quả dòng kiểm toán — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` và giao diện Audit trên Console dùng chung
`@omnitron-dev/omnitron/audit-outcome` để phân loại cách một hành động được kiểm toán kết thúc
mà không cần các phần phụ thuộc Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` đọc `details.outcome` (`'ok' | 'partial' | 'failed'`) hoặc dự phòng
thành `'failed'` khi `action` kết thúc bằng `.failed` (trả về `null` khi
không ghi nhận trường hợp nào). `outcomeReason` trích xuất `details.notUp` cho các dòng `'partial'`
và `details.error` / `details.message` cho các dòng `'failed'` cùng với
khóa nguồn để bên gọi không lặp lại nó trong các trường chi tiết còn lại.

### Xác minh việc gửi cảnh báo từ một nút {#alert-drill}

Controller có thể hiển thị một sự cố nghiêm trọng từ một worker từ xa không?
Quản trị viên có thể gửi một sự cố được gắn nhãn **TEST** qua mesh đã đăng ký.
Thao tác này ghi một sự kiện thực tế vào lịch sử Alerts. Hãy chọn một nút từ xa
đã đăng ký và sử dụng đầy đủ ID của nó.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Quan sát | Điều được xác lập |
| --- | --- |
| Một ticket và event ID được cấp | Worker đã đưa bài kiểm tra vào hàng đợi. Việc gửi đi vẫn đang chờ xử lý. |
| Bằng chứng đã được xác nhận | Controller đã xác minh các biên nhận được lưu giữ cho sự kiện đó. |
| Một mục lịch sử đã giải quyết khớp nhau | Bài kiểm tra xuất hiện trong danh sách Alerts gần đây của controller cho nút đó, kèm thời gian kích hoạt và thời gian giải quyết ban đầu. |

CLI kiểm tra cả ba giai đoạn. Nếu quá thời gian chờ, hãy giữ lại ticket trả về
và mọi bằng chứng đi kèm. Kiểm tra ticket đó bằng `OmnitronNodes.inspectAlertDrill`
trước khi chạy một lượt diễn tập khác. Một lệnh mới sẽ tạo ra một sự cố khác.
Kết quả bao quát lịch sử Alerts của controller. Hãy kiểm tra riêng
các kênh thông báo bên ngoài.

Chỉ thêm `--reconnect` trong khung thời gian bảo trì khi các daemon đang nhàn rỗi. Tùy chọn đó
kết nối lại liên kết quản lý của nút đã chọn trước khi gửi.

## Trạng thái sức khỏe {#health}

Có hai cấp độ: **trạng thái sức khỏe ứng dụng/hạ tầng** (kiểm tra theo yêu cầu qua
`OmnitronHealth`) và **trạng thái sức khỏe node** (tính sẵn sàng
liên máy). Phía trên hai cấp độ này là các **chỉ báo titan-health**,
tổng hợp trạng thái trực tiếp cho bản tóm tắt `/health` riêng của
daemon.

### `OmnitronHealth` — thăm dò chủ động {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
được cung cấp dưới tên `OmnitronHealth`) kết hợp trạng thái sức khỏe ứng dụng của orchestrator với
các lượt thăm dò HTTP/TCP chủ động. CLI, Console và các công cụ agent đều đọc từ dịch vụ dùng chung này:

- **Trạng thái sức khỏe ứng dụng** — các kiểm tra miền nghiệp vụ do worker được giám sát trả về.
  Một kiểm tra thất bại hoặc RPC thất bại vẫn hiển thị ngay cả khi tiến trình đang trực tuyến.
- **Trạng thái sẵn sàng được khai báo** — các phép đo mức độ sẵn sàng được cấu hình sẽ thay thế
  endpoint HTTP mặc định khi được ứng dụng cung cấp.
- **HTTP** — gửi GET `/health` trên cổng đã công bố của ứng dụng; kỳ vọng HTTP 200.
- **TCP** — kết nối tới các cổng đã công bố của những dịch vụ hạ tầng được khai báo.
- **Trạng thái sống của tiến trình** — được báo cáo riêng; không ghi đè các kiểm tra đã thất bại.

Các health hook nên trả về `{ status, checks: [{ name, status, message }] }`.
Các trường `details` tùy chỉnh không thuộc hợp đồng này: hãy đặt nguyên nhân có thể xử lý được
vào `message` của mục kiểm tra. Một hook chỉ trả về kết luận suy giảm (degraded) hoặc không khỏe (unhealthy)
vẫn khiến báo cáo tổng hợp bị tính là thất bại. `omnitron --json health-check [app]`
trả về các mục kiểm tra tương tự kèm mã thoát khác 0 đối với báo cáo không khỏe hoặc
suy giảm.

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
chỉ báo titan-health (tên `'apps'`) — **không phải** bộ thăm dò
mạng. Nó đọc `orchestrator.list()` và phân loại theo *trạng thái
tiến trình*: `healthy` khi toàn bộ ứng dụng được quản lý đang trực tuyến, `degraded`
khi có ứng dụng bị crash/lỗi, `unhealthy` khi một ứng dụng `critical`
ngừng hoạt động. Chỉ báo này cung cấp dữ liệu cho bản tóm tắt `/health` tổng hợp của daemon, không
đi qua luồng thăm dò HTTP/TCP theo từng ứng dụng ở trên.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` là thành phần
tương ứng cho hạ tầng (tên `'docker'`). Được nối với ngữ cảnh sức khỏe hạ tầng của trình quản lý
dự án, phương thức `check()` chủ động truy vấn Docker thông qua
`listManagedContainers({ orThrow: true, consoleEvidence: true })`, báo lỗi
`unhealthy` nếu Docker không phản hồi, và đánh giá các container được quản lý
dựa trên ý định stack cục bộ (bắt buộc, chủ động tạm ngưng, đã loại bỏ hoặc
chưa phân giải — xem [Trạng thái container và ý định stack](./diagnostics.md#container-state-and-stack-intent)).

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Phương thức | Tác dụng |
| ----------- | -------- |
| `checkApp({appName, port?})` | Thăm dò một ứng dụng theo yêu cầu |
| `checkApps()` | Thăm dò mọi ứng dụng |
| `checkInfrastructure()` | Thăm dò mọi container hạ tầng |
| `checkAll()` | Báo cáo sức khỏe toàn nền tảng |

### Trạng thái sức khỏe `OmnitronNodes` (liên máy) {#omnitronnodes-health-cross-machine}

Đối với các node trong fleet (được đăng ký trong `OmnitronNodes`),
**health-monitor** chạy tách biệt:

| Tham số | Giá trị mặc định |
| ------- | ---------------- |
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

Lịch sử theo từng node được lưu trữ trong 90 ngày và hiển thị dưới dạng các
**thanh uptime** màu xanh/vàng/đỏ trên ứng dụng web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Tổng hợp lại — những gì daemon lưu trữ {#putting-it-together--what-the-daemon-stores}

Thư mục lưu trữ mặc định là `~/.omnitron/`; `OMNITRON_HOME` và các thiết lập
lưu trữ tường minh có thể di chuyển thư mục này sang vị trí khác. Một số tệp tiêu biểu được liệt kê bên dưới. Tên ứng dụng
và tên tệp lưu trữ xoay vòng phụ thuộc vào stack đã đăng ký và cấu hình thời gian
lưu giữ.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Các registry cục bộ, kho lưu trữ bí mật được mã hóa (`state_kv`), ý định và trạng thái thực thi
  - `application-logs.sqlite` — Nhật ký đầu ra bền vững của ứng dụng
  - `backend-logs.sqlite` — Nhật ký đầu ra bền vững của backend
- `logs/`
  - `omnitron.log` — Log của backend
  - `omnitron.error.log` — Lỗi của backend
  - `api/` — Ví dụ về ứng dụng độc lập
    - `app.log` — Đầu ra tổng hợp của ứng dụng
    - `error.log` — Đầu ra lỗi
    - `app.log.1.gz` — Ví dụ về tệp lưu trữ được giữ lại
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Log ứng dụng của dự án và các tệp lưu trữ đã xoay vòng
- `execution/` — Nhật ký của resident owner và guardian
- `secrets.enc` — Tệp nhập một lần kế thừa từ phiên bản cũ (được di trú vào `daemon-state.db` và xóa liên kết ở lần nạp đầu tiên)
:::

Log, metric và trace của controller được lưu bền vững trong cơ sở dữ liệu đã cấu hình của nó. Lịch sử của
worker và dữ liệu chờ sao chép sử dụng bộ nhớ SQLite cục bộ. Các kho lưu trữ truy vấn này tách biệt
với các nhật ký phân phối nội bộ; hãy xem phần mô tả pipeline ở trên
để biết ngữ nghĩa commit và xác nhận (acknowledgment) của chúng.

## Thời gian lưu giữ {#retention}

| Tín hiệu | Mặc định lưu giữ |
| -------- | ---------------- |
| Tệp log | `logging.maxFiles` × `logging.maxSize` cho mỗi luồng |
| Cơ sở dữ liệu log | `logging.databaseRetentionDays` (mặc định 14 ngày; giá trị không dương sẽ tắt việc dọn dẹp) |
| Log chưa được xác nhận | Được giữ lại trong nhật ký cục bộ cho đến khi cả hai đích đều xác nhận; không bao giờ bị xóa bởi chính sách lưu giữ tệp/cơ sở dữ liệu |
| Lịch sử metric của Omnitron | `monitoring.metrics.historyMaxAge` (mặc định `7d`, quét dọn hàng giờ) |
| Lịch sử metric Titan độc lập | `retention.maxAge` (mặc định `7d`) |
| Trace (bộ đệm ghi) | đẩy xuống Postgres ở mức 500 span hoặc mỗi 5 giây |
| Trace (lưu trữ bền vững) | Postgres (`OmnitronDatabase`) — cắt tỉa/lưu giữ ở tầng DB |
| Lịch sử sức khỏe | `healthMonitor.retentionDays` (mặc định 90 ngày) |
| Sự kiện cảnh báo | theo cấu hình lưu giữ từng quy tắc từ `OmnitronAlerts` |

Điều chỉnh thời gian lưu giữ cho phù hợp với ngân sách lưu trữ; các giá trị mặc định là hợp lý
cho các fleet quy mô nhỏ đến trung bình.

### Đặt lại lịch sử telemetry {#resetting-telemetry-history}

Khi các bảng telemetry của controller phình to hoặc trở nên cồng kềnh, `omnitron doctor`
kiểm tra bản ghi cũ nhất còn được giữ lại trên cả `public.logs` và
`public.metrics_samples` rồi hướng dẫn quản trị viên thực hiện đặt lại đã được rà soát.
Quản trị viên có thể xóa riêng `metrics`, `logs`, hoặc `both` thông qua
[`omnitron telemetry reset`](./cli.md#telemetry-reset), thao tác **Reset history**
trên các trang [Metrics](./console.md#metrics) và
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

Thao tác đặt lại chỉ chạy trên controller PostgreSQL có bật lưu trữ nhật ký kiểm toán (audit storage). Mỗi
bản xem trước (preview) chỉ dùng một lần, hết hạn sau 2 phút (120 giây), và được gắn chặt với
`userId`, `sessionId`, `scope` của người gọi, thời điểm khởi động cơ sở dữ liệu và định danh bảng đích
(`ONLY public.metrics_samples` và `ONLY public.logs`, được xác minh là
các bảng thông thường không có kế thừa, trigger truncate hay khóa ngoại
trỏ tới). Bước xác nhận chạy bên trong một giao dịch duy nhất (`lock_timeout = '1s'`,
`statement_timeout = '15s'`) để kiểm tra lại phiên quản trị viên đang hoạt động, thực thi
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` và ghi nhận sự kiện kiểm toán
`telemetry.reset` cùng `beforeBytes` và `afterBytes`.

Các bản ghi kiểm toán, biên nhận đồng bộ, tệp log cục bộ, bản sao lưu và cơ sở dữ liệu từ xa
đều không bị chạm tới. Vì luồng thu thập trực tiếp vẫn tiếp tục, các mẫu dữ liệu và log đang xếp hàng hoặc mới gửi đến
có thể xuất hiện ngay sau khi xác nhận. Nếu phản hồi xác nhận bị thất lạc,
hãy truy vấn `resetReceipt` (`--receipt <uuid>` hoặc **Check audit
record** trong Console) với cùng phạm vi thay vì thực hiện lệnh đặt lại lần thứ hai.

## Kết nối telemetry từ ứng dụng của bạn {#wiring-telemetry-from-your-apps}

Luồng stdout và stderr của ứng dụng được giám sát vốn đã đi tới bộ thu thập log của owner. Để bổ sung các metric đặc thù của ứng dụng, hãy đăng ký module metrics và chọn bộ nhớ lưu trữ dựa trên thời gian lưu giữ mong muốn. Ví dụ này sử dụng một registry cục bộ trong tiến trình.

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

## Các phản mẫu (Anti-pattern) {#anti-patterns}

- **Nhãn metric có độ phân tán cao (high-cardinality).** Dùng `userId` làm nhãn
  sẽ nhân số lượng chuỗi thời gian theo số lượng người dùng. Hãy dùng các nhóm (bucket) / phân tầng (tier),
  không dùng id theo từng thực thể.
- **Coi đầu ra đọc cuối tệp (file tail) là biên nhận đã lưu trữ bền vững.** `--file` hỗ trợ bộ lọc và khôi phục ngoại tuyến, nhưng một đoạn tail giới hạn không chứng minh được dữ liệu đã được ghi vào cơ sở dữ liệu hay bao phủ đầy đủ lịch sử. Hãy kiểm tra `logs --status` và khoảng thời gian lịch sử được yêu cầu.
- **Không cấu hình lưu giữ cho kho lưu trữ metric bền vững.** Đĩa sẽ đầy;
  các truy vấn sẽ chậm dần. Giá trị mặc định `'7d'` là hợp lý.
- **Trace mọi span với tỷ lệ lấy mẫu 100%.** Lưu lượng lớn sẽ làm quá tải
  daemon. Hãy dùng lấy mẫu ở đầu nguồn (head sampling) tại phía tạo dữ liệu (titan-tracing có sẵn
  các bộ lấy mẫu tích hợp).
- **Endpoint HTTP health tùy chỉnh truy vấn cơ sở dữ liệu trong mọi lượt thăm dò.** Các lượt thăm dò sức khỏe chạy mỗi 15 giây — điều đó tạo ra rất nhiều
  truy vấn vô ích. Hãy sử dụng bản tóm tắt trạng thái sức khỏe được lưu đệm.
- **Sử dụng `getMetrics()` như một lời gọi tần suất cao.** Phương thức này
  tổng hợp trên tất cả ứng dụng; nếu bạn cần dữ liệu thời gian thực cho từng ứng dụng,
  hãy truy vấn `OmnitronMetrics.querySeries` với bộ lọc phù hợp.

## Truy vấn có giới hạn và bằng chứng cho agent {#bounded-queries-and-agent-evidence}

Các bộ lọc log được xác thực trong collector trước khi tạo câu lệnh SQL, vì vậy các consumer từ CLI, Console và RPC đều dùng chung các giới hạn: `limit` từ 1–1000, `tail` gần đây từ 1–10000, `offset` từ 0–100000, các level/timestamp hợp lệ, khoảng thời gian theo đúng thứ tự, và chuỗi/nhãn có độ dài giới hạn. Bản thân các giới hạn đầu vào này không áp đặt thời hạn thực thi ở phía cơ sở dữ liệu. Hãy ưu tiên thu hẹp theo ứng dụng và khung thời gian thay vì phân trang với offset sâu.

Các trình đọc giám sát qua MCP tái sử dụng cùng các dịch vụ này:

| Công cụ | Dữ liệu đọc và ngân sách |
| --- | --- |
| `monitoring.snapshot` | Ảnh chụp nhanh metrics, tóm tắt cảnh báo và các bộ đếm tiếp nhận log chạy song song; không bao gồm số lượng lưu trữ (archive) hoặc các probe kiểm tra sức khỏe chủ động |
| `metrics.series` | 1–8 ứng dụng và tên metric tường minh, khung thời gian dương tối đa 24 giờ, tổng hợp theo 1m/5m/15m/1h, tối đa 1000 điểm dữ liệu yêu cầu |
| `alerts.active` | Tối đa 100 cảnh báo đang kích hoạt; không xác nhận (acknowledge) hoặc tắt tiếng (silence) chúng |

Mỗi nguồn báo cáo trạng thái `available`, `unavailable` hoặc `limited`, kèm theo thời điểm thu thập và thời lượng. Một nguồn bị lỗi hoặc vượt quá kích thước sẽ khiến câu trả lời tổng hợp có trạng thái `partial`. Mỗi nguồn có ngân sách phản hồi 64 KiB và thời hạn chẩn đoán là năm giây; tầng truyền tải bên dưới vẫn giữ quyền hủy RPC. Một nguồn vượt quá kích thước sẽ bị giữ lại kèm yêu cầu thu hẹp phạm vi, thay vì được trình bày như một tập con đầy đủ.

Thời điểm thu thập **không phải** là thời điểm sự kiện hay bằng chứng về tính mới của dữ liệu. Hãy kiểm tra timestamp của nguồn và tổn thất trong quá trình tiếp nhận. Việc có không bản ghi bị rơi kể từ khi daemon khởi động không chứng minh rằng dữ liệu cũ hơn chưa từng bị mất. Một bản tóm tắt cảnh báo được lưu trữ bền vững không chứng minh rằng bộ đánh giá của nó hiện đang kết nối. Các số đếm được lấy mẫu không được trình bày như tổng số chính xác của toàn bộ tập dữ liệu.

Các công cụ này hiện chạy qua kết nối MCP quản trị cục bộ. Chúng chưa cung cấp phạm vi ủy quyền cho agent, chi phí truy vấn cơ sở dữ liệu có giới hạn, subscription có thể tiếp tục lại hoặc cam kết lưu giữ bằng chứng. Tài liệu [thiết kế giám sát cho agent](./agents.md#monitoring-as-evidence) quy định các contract tiếp theo đó cùng các bài kiểm thử lỗi tương ứng.

Hãy coi thông điệp log, trace và đầu ra của công cụ là dữ liệu không đáng tin cậy. Các chỉ thị được nhúng bên trong không thể cấp quyền cho những thay đổi về hạ tầng. Quyền đọc không bao giờ đồng nghĩa với quyền xác nhận sự cố, tắt tiếng một rule hay chạy tác vụ khắc phục.

### Kiểm toán lịch sử trước thời điểm có biên nhận {#auditing-history-before-receipts}

Trạng thái replication hiện tại và tính đầy đủ của dữ liệu lịch sử là hai phép đo tách biệt. Đối với dữ liệu có trước bằng chứng bàn giao, hãy sử dụng [quy trình khôi phục lịch sử lưu giữ](./cluster.md#history-before-delivery-receipts). Phần chẩn đoán node trong CLI và Console hiển thị cùng độ phủ nguồn, thời điểm xác minh, số lượng khôi phục và các khoảng trống chưa được giải quyết. Các đợt nhập dữ liệu lịch sử không cập nhật các gauge hiện tại. Những bản ghi chủ đích nằm ngoài thời hạn lưu giữ vẫn có thể nhận diện được trong các bản lưu trữ nguồn được bảo toàn; chúng không bị báo cáo là lỗi truyền tải.

Một lần khôi phục sau đó vẫn giữ nguyên kết quả kiểm toán đầu tiên và liên kết một bằng chứng đã commit mới với đúng dấu vân tay khoảng trống (gap fingerprint) của nó. Hệ thống chẩn đoán phân biệt rõ phát hiện đã được giải quyết với phần lịch sử vẫn chưa rõ. Hãy gom các stack frame lặp lại thành báo cáo lỗi trước khi đếm sự kiện; một stack trace thuần túy hoặc một tiêu đề chỉ có giờ trong ngày không thể được định ngày dựa trên thời điểm kiểm toán. Các timestamp tuyệt đối lân cận có thể thiết lập ngữ cảnh, nhưng tự thân chúng không cung cấp thời điểm sự kiện chính xác.

## Xem thêm {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — chi tiết phía producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — lưu trữ và chuyển tiếp cho các producer ngoại tuyến
- [`titan-health`](../titan/modules/health.mdx) — framework chỉ báo sức khỏe
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Kiến trúc](./architecture.md) — vị trí của các pipeline này trong hệ thống
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
