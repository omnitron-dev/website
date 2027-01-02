---
id: "vi/omnitron/projects"
slug: "/vi/docs/omnitron/projects"
title: "Dự án và stack"
description: "Tạo hoặc đăng ký các dự án Xec và Kysera, vận hành các lệnh chạy một lần và giám sát các ứng dụng trong các môi trường được đặt tên."
locale: "vi"
canonicalId: "omnitron/projects"
canonicalSha256: "437292505b634d78"
---

# Dự án và stack {#projects-and-stacks}

Đăng ký một repository chỉ một lần. Một dự án sở hữu các ứng dụng và thư viện nội bộ của nó; một stack chọn các ứng dụng, hạ tầng và vị trí triển khai cho một môi trường được đặt tên. `local`, `test`, `stage` và `prod` là những tên stack thông thường, không phải các dự án riêng biệt. Một stack có thể chạy trên một máy hoặc trải dài trên nhiều node, kết hợp các tiến trình, container và các service bên ngoài được cấu hình tường minh.

| Ranh giới | Sở hữu | Không ngụ ý |
| --- | --- | --- |
| Dự án | Repository, định nghĩa ứng dụng, thư viện nội bộ, cấu hình stack | Một máy chủ hoặc một môi trường duy nhất |
| Stack | Lựa chọn ứng dụng, ghi đè service, các node, chính sách triển khai | Một dự án mới hoặc một bản sao mã nguồn |
| Vị trí triển khai | Một ứng dụng/service cụ thể trên một node vật lý | Quyền sở hữu toàn bộ stack |
| Kết nối service | Điểm đích và thông tin xác thực tường minh của bên tiêu thụ | Quyền triển khai hoặc dừng bên cung cấp |

Giữ mã nguồn dùng chung nội bộ trong các workspace package. Tải các thư viện được đánh phiên bản độc lập từ [package registry của Omnitron](../getting-started/package-registry.md) và khóa phiên bản của chúng. Một bản checkout phát triển là một ghi đè cục bộ tường minh, không phải một dependency production trỏ tới hệ thống tệp của một repository khác.

## Chọn dự án theo khối lượng công việc {#choose-a-project}

Omnitron 0.4.15 cung cấp các lựa chọn độc lập cho tự động hóa, lưu trữ và giám sát trong **Projects → Create project**. Hãy chọn một tác vụ bên dưới để xem lệnh CLI tương ứng. Chạy từng ví dụ trong thư mục trống riêng của nó.

:::tabs{label="Chọn một dự án độc lập"}
:::tab{label="Xec" value="xec"}
Dùng Xec cho một tác vụ kiểm tra repository theo yêu cầu. Mẫu khởi tạo chỉ có một runtime dependency duy nhất là `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Lệnh này kiểm tra các chương trình được tạo bằng Node, in ra tên tệp và thoát. Hãy mở rộng `starter-task.js` với công việc kiểm tra mà bạn muốn thực hiện.
:::
:::tab{label="Kysera" value="kysera"}
Dùng Kysera khi một script cần lưu trữ và truy xuất dữ liệu. SQLite cho phép bạn thử nghiệm toàn bộ luồng ngay trên máy của mình.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Lệnh này tạo `starter_events` trong `starter.sqlite`, chèn một sự kiện thông qua executor của Kysera và đọc lại sự kiện đó theo ID. Đối với cơ sở dữ liệu PostgreSQL hoặc MySQL hiện có, hãy chọn `--database postgresql` hoặc `--database mysql` khi khởi tạo và cung cấp `PROJECT_OBSERVATIONS_DATABASE_URL` khi chạy lệnh. Hãy sử dụng một cơ sở dữ liệu nơi ví dụ có thể tạo bảng và ghi một dòng dữ liệu.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Kết hợp cả hai cho một tác vụ cần để lại kết quả bền vững, chẳng hạn như ghi lại kết quả của một lần kiểm tra cục bộ.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec kiểm tra các chương trình và gọi lệnh dữ liệu. Kết quả đầu ra bao gồm ID sự kiện đã lưu. Mỗi lần chạy mới sẽ ghi một dòng. Manifest bao gồm Xec, executor của Kysera, Kysely và driver SQLite. Hãy thêm các truy vấn báo cáo và lịch chạy khi khối lượng công việc yêu cầu.
:::
:::

Mỗi ví dụ đều chạy đến khi hoàn tất và khai báo không có stack nào. Nếu một tiến trình cần duy trì hoạt động trực tuyến, hãy chọn `--service node` cho một worker thuần túy hoặc `--service titan` cho vòng đời ứng dụng của Titan. Khi đó Omnitron sẽ khai báo một stack `dev` và quan sát trạng thái sẵn sàng của worker. Bạn có thể kết hợp một trong hai loại service này với cùng các lựa chọn về tự động hóa và lưu trữ.

Để vận hành tác vụ thông qua controller, hãy tạo định nghĩa của nó trong thư mục dự án bằng `npm run --silent pipeline`. Tệp README được tạo sẽ hướng dẫn bạn từng bước kiểm tra, lưu, rà soát và khởi chạy đúng định nghĩa đó. Lần chạy và đầu ra của nó sẽ xuất hiện dưới mục **Pipelines** trong workspace hệ thống. Bước rà soát sẽ ghim đồ thị thực thi và thư mục làm việc. Quá trình thực thi sử dụng mã nguồn và các dependency có mặt tại đó khi lượt chạy bắt đầu.

[Phiên hỏi đáp Studio](./studio.md#try-agent-studio) cung cấp một cách tiếp cận có hướng dẫn để chọn các khả năng tương tự và xem xét tác động của chúng trước khi tạo tệp.

## Đưa dự án Xec hoặc Kysera hiện có vào quản lý {#bring-an-existing-project}

Từ repository hoặc thành viên workspace mà bạn muốn quản lý, hãy kiểm tra các khai báo package được phát hiện, tạo cấu hình, sau đó đăng ký thư mục.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Bản xem trước sẽ đọc các package manifest và các thành viên workspace npm, Yarn hoặc pnpm đã khai báo. Thao tác ghi chỉ thêm tệp `omnitron.config.ts` với `apps` và `stacks` rỗng. Các script, dependency, lockfile và cơ sở dữ liệu hiện có của bạn vẫn giữ nguyên vòng đời hiện tại. Nếu repository đã có cấu hình, hãy rà soát lại và đi thẳng tới bước đăng ký.

## Bắt đầu với một cấu hình duy nhất {#start-with-one-configuration}

Định nghĩa các ứng dụng một lần trong `omnitron.config.ts` ở thư mục gốc và mô tả các môi trường trong map `stacks` của nó. Đăng ký thư mục gốc, sau đó dùng cùng một danh tính dự án ở mọi nơi:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Xem [cấu hình](./configuration.md), [ghi đè hạ tầng](./infrastructure.md#stack-level-overrides) và [phê duyệt bản phát hành](./releases.md). Việc thăng cấp một bản phát hành không tạo ra một dự án khác.

## Kết hợp cấu hình trong một repository lớn {#compose-configurations-in-a-large-repository}

Một thư mục cấu hình được duy trì độc lập bên trong cùng một repository có thể đóng góp các stack cho dự án sở hữu nó. Nó vẫn là một nguồn cấu hình, không trở thành một workspace khác trong menu dự án. Mọi stack nguồn đều nhận một tên tường minh và duy nhất trong dự án sở hữu:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console cung cấp thao tác tương tự thông qua **Projects → Import stacks**. Thư mục phải phân giải nằm bên trong repository đã đăng ký; symlink không thể thoát ra ngoài ranh giới đó. Phải ánh xạ toàn bộ các stack nguồn đã cấu hình và do người dùng tạo. Mọi xung đột tên đều bị từ chối. Cấu hình là mã dự án có thể thực thi: việc nhập cấu hình là một thao tác dành cho quản trị viên.

Một lệnh `project add` mới cho một thư mục đã thuộc sở hữu của một dự án đã đăng ký sẽ bị từ chối kèm hướng dẫn nhập các stack của nó. Phần cài đặt dự án hiển thị các nguồn cấu hình; điều hướng vẫn giữ nguyên là **dự án → stack**.

## Hợp nhất bản đăng ký cũ mà không làm gián đoạn ứng dụng {#consolidate-an-older-registration-without-interrupting-applications}

Nếu một thư mục con của repository trước đây đã được đăng ký với tên `sample-research`, hãy gắn danh tính runtime hiện có của nó một cách tường minh:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Thao tác này xóa dự án danh mục riêng biệt một cách nguyên tử và gán cấu hình của nó cho `sample`. Nó không dừng, khởi động lại hay đổi tên các tiến trình. Các cài đặt tự động khởi động, secret, checkpoint, danh tính log/metric và các bản đăng ký thử nghiệm hiện có vẫn giữ nguyên namespace ban đầu. Các thao tác stack trên CLI sẽ phân giải tên công khai về các namespace đó. `omnitron logs sample/research/api` phân giải tới cùng ứng dụng như tên cũ của nó. Thông tin chẩn đoán tiến trình ở mức thấp vẫn có thể hiển thị tên runtime được giữ lại.

Log và metric trên toàn dự án bao gồm các nguồn cấu hình thuộc quyền sở hữu; việc chọn một stack sẽ thu hẹp phạm vi về nguồn đó. Console khôi phục lựa chọn đã lưu của bản đăng ký trước đây bên trong dự án sở hữu. Bản đồ hạ tầng cũng sử dụng cùng quyền sở hữu này.

RPC yêu cầu `expectedRevision`; CLI và Console cung cấp revision danh mục mà chúng đã đọc. Một thay đổi đồng thời sẽ làm thao tác bị từ chối thay vì ghi đè lên nó. Quyền sở hữu cấu hình và việc xóa hàng dự án cũ được commit cùng nhau trong SQLite với độ bền đồng bộ FULL. Quá trình khôi phục và liệt kê sao lưu cơ sở dữ liệu bao gồm mọi nguồn.

Để hoàn tác chỉ riêng thay đổi quyền sở hữu mà không quay lui lịch sử mới hơn:

```bash
omnitron project configuration detach sample research
```

Lệnh này khôi phục bản đăng ký độc lập trước đó và bảo toàn trạng thái runtime của nó. Không được khôi phục một cơ sở dữ liệu daemon hoàn chỉnh cũ đè lên telemetry mới hơn để hoàn tác một lần nhập. Một dự án sở hữu có các cấu hình đã nhập sẽ không thể bị xóa cho đến khi chúng được tách ra.

## Tái sử dụng service qua ranh giới dự án {#reuse-a-service-across-project-boundaries}

Một dự án tiêu thụ không nhập cấu hình của bên cung cấp hay chia sẻ vòng đời của nó. Hãy khai báo một điểm đích bên ngoài bằng `serviceOverrides.external` của một stack; ràng buộc thông tin xác thực của bên tiêu thụ thông qua các tiện ích secret của dự án. Bên cung cấp vẫn chịu trách nhiệm về việc triển khai, dữ liệu và tính sẵn sàng của mình. Việc dừng bên tiêu thụ không được phép dừng bên cung cấp đó hoặc xóa dữ liệu của nó. Hãy dùng các thông tin xác thực tách biệt, có đặc quyền tối thiểu cho từng stack tiêu thụ, kèm theo phiên bản API/giao thức và chính sách tương thích tường minh.

Hiện tại các kết nối này là các endpoint tường minh. Một ghi đè bên ngoài sẽ tắt việc cấp phát cục bộ cho service đó; topology báo cáo bằng chứng cấu hình, không phải bằng chứng về lưu lượng thực tế hay trạng thái sức khỏe. Khám phá hợp đồng liên dự án, tự động lựa chọn bên cung cấp và triển khai nhận biết bên tiêu thụ là các khả năng control-plane trong tương lai, không phải các quyền được ngụ ý bởi một endpoint hay một tên hiển thị dùng chung.

Xem [không gian làm việc topology](./topology.md) và [hợp đồng control-plane bền vững](./resilient-control-plane.md) để hiểu sự khác biệt giữa vị trí triển khai mong muốn, trạng thái quan sát được và quá trình thực thi đã được phê duyệt.


## Xác minh việc khởi chạy stack độc lập {#verify-a-standalone-stack-start}

Để giữ một stack cục bộ chạy trên mã đã rà soát trong khi bản checkout của lập trình viên thay đổi, hãy [chuẩn bị và chọn một bản phát hành cục bộ](./releases.md#pin-a-local-stack). Ghi lại lựa chọn cho từng stack. Các thư mục làm việc và dữ liệu bền vững của nó vẫn gắn với dự án đã đăng ký. Đường dẫn checkout không phải là bằng chứng cho chế độ phát triển: hãy kiểm tra danh tính bản phát hành của ứng dụng đang chạy. Xem [chế độ phát triển và bản phát hành đã chọn](./releases.md#development-mode-and-a-selected-release) để biết ranh giới lựa chọn trên toàn stack hiện tại và hành vi HMR.

Trước khi khởi chạy một stack cục bộ, hãy mở **Stacks → Diagnose** hoặc chạy `omnitron stack diagnose sample local`. Kiểm tra chỉ đọc này cho biết ai đang quản lý từng service và các điều kiện tiên quyết nào có thể được xác minh trong khi các ứng dụng đang dừng.

Khi bạn dự định khởi chạy stack, hãy chạy `omnitron --json stack start sample local`. Kiểm tra mã thoát, `data.outcome`, cùng các số đếm `data.online` và `data.total`. Một lần khởi chạy một phần trả về mã thoát 1. Nếu kết nối bị ngắt, hãy đọc trạng thái hiện tại trước khi gửi một yêu cầu khởi chạy khác.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Mở mục **Applications** của stack trong Console hoặc đọc các hàng **Apps** trong trạng thái CLI. **Process** và **Health** là các cột tách biệt: các tiến trình đang trực tuyến vẫn có thể thất bại ở các kiểm tra miền nghiệp vụ. Tóm tắt trạng thái sức khỏe của stack xác định các cảnh báo, lỗi và quan sát bị thiếu; phần chi tiết vẫn giữ thông tin ứng dụng và node. **Start prerequisites** kiểm tra cấu hình và cấp phát mà không khởi chạy bất cứ thứ gì. Xem [chỉ số tiến trình và trạng thái sức khỏe](./diagnostics.md#process-health-and-start-prerequisites).

Các triển khai độc lập sử dụng quy trình khởi chạy thông thường. Trên một cụm HA đã đăng ký tham gia, một người vận hành đang khôi phục một bản cài đặt đã dừng trước đó có thể [tiếp tục chạy bản phát hành đã xác minh](#resume-installed-applications).

## Dừng stack có xác nhận {#confirmed-stack-stops}

Trong Console, chọn **Review stop…** trên thẻ stack hoặc trang chi tiết của stack đó. Người xem cũng có thể lấy danh mục chỉ đọc tương tự bằng lệnh
`omnitron --json stack stop <project> <stack> --dry-run`. Mỗi hàng xác định nút, đăng ký runtime,
các ứng dụng và container. Process owner không khả dụng hoặc liên kết nguồn bị thiếu sẽ
hiển thị kèm lý do và ngăn việc xác nhận. Việc mở hoặc đóng màn hình rà soát
không làm thay đổi cơ chế tự động khôi phục hay tạo thao tác dừng.

Chọn dừng **ứng dụng và hạ tầng** (mặc định) hoặc
**chỉ ứng dụng**, giữ lại các container của stack. Với lựa chọn sau, hãy dùng
`--keep-infrastructure` trong cả bước rà soát và thực thi:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Người vận hành có thể xác nhận danh mục đã rà soát trong Console. Để tự động hóa, hãy truyền
`data.digest` trả về vào cùng lệnh đó với `--review <digest>`.
Quản trị viên cục bộ đang chuẩn bị chuyển đổi runtime nguội cũng có thể truyền
`--for-runtime <artifact>` (giữ lại hạ tầng ở trạng thái nguội và giữ các bản sao lưu)
và `--backup-window-minutes <1-60>` (mặc định `15`).
Digest ràng buộc chế độ đã chọn cũng như danh mục ứng dụng/tài nguyên.
Thay đổi chế độ, thế hệ tiến trình, cấp phát hoặc danh sách tài nguyên đều yêu cầu rà soát lại.
Mã thoát khác không và digest bằng null nghĩa là không thể xác minh toàn bộ tác động.
Sau khi mạng bị ngắt không rõ trạng thái, hãy kiểm tra trạng thái dừng chung, cục bộ hoặc `--keep-infrastructure`
bằng lệnh `omnitron stack status <project> <stack>` (kiểm tra `stopOperation`).
Đối với thao tác dừng **toàn phần** từ xa (không có `--keep-infrastructure`), hãy xác nhận trạng thái bằng
`omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>`;
đối với các bản phát hành bất biến đã chọn trên các nút nhận đã đăng ký, hãy xác nhận quá trình khởi chạy bằng
`omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>`
(xem [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` chuẩn bị một kế hoạch đã được kiểm tra quyền sở hữu trên
**mọi nút tham gia trước khi gửi bất kỳ lệnh dừng nào**. Mỗi nút ghi lại định danh thao tác
trong nhật ký SQLite riêng của nó, các thế hệ ứng dụng hiện tại và
ID container Docker bất biến. Kế hoạch hết hạn sau mười phút trước khi thực thi.
Giai đoạn chuẩn bị không dừng ứng dụng hay xóa container.

Sau khi được chấp nhận, controller vô hiệu hóa bền vững cơ chế tự động khôi phục stack. Process
owner lưu trữ bền vững một hàng rào thực thi riêng biệt trước khi chấm dứt bất kỳ tiến trình nào. Hàng rào đó
cũng từ chối các lần khởi động lại của watcher, mở rộng quy mô và khởi động khôi phục tự động. Một lệnh
khởi động stack mới tường minh chỉ có thể gỡ bỏ hàng rào này sau khi thao tác dừng trước đó được xác nhận.

Ở chế độ mặc định, các ứng dụng kết thúc trước hạ tầng của chúng.
Quá trình đối soát hạ tầng và cấp phát tài nguyên đã được chấp nhận trước đó sẽ được xả hết trước khi
xóa container một cách êm đẹp. Các Docker volume được giữ lại. Tiến trình thoát lỗi
sẽ ngăn việc xóa hạ tầng trên nút đó.

Với `--keep-infrastructure`, việc kết thúc ứng dụng và hàng rào thực thi của nó vẫn
giống như vậy, nhưng các container hiện có, quyền sở hữu hạ tầng và danh mục đích từ xa
vẫn được giữ nguyên. Bản phát hành đã chọn không đổi. Cơ chế tự động khôi phục ứng dụng
bị vô hiệu hóa ở cả hai chế độ: việc giữ lại container không tự kích hoạt lại ứng dụng
sau khi backend hoặc owner khởi động lại. Hãy dùng lệnh khởi động stack tường minh khi bảo trì
hoàn tất. Do đó, một stack ứng dụng đã dừng vẫn có thể có hạ tầng đang chạy;
hãy kiểm tra riêng `stack runtime` và chẩn đoán hạ tầng. Các stack khác
và kết nối RPC của nút vẫn khả dụng.

Nút chỉ trả về biên nhận bền vững sau khi việc chấm dứt tiến trình, thu hồi các dịch vụ RPC
và kết quả hạ tầng được yêu cầu đã được xác nhận: không còn container nào
đối với thao tác dừng toàn phần, hoặc vẫn là các ID container được giữ lại đó đối với thao tác chỉ dừng ứng dụng.
Danh mục container được giữ lại bị thay đổi sẽ khiến thao tác ở trạng thái chưa được xác nhận. Thử lại một định danh thao tác
sẽ đối soát biên nhận của nó; một biên nhận cũ không thể xác nhận cho một thế hệ ứng dụng
về sau. Hết thời gian chờ hoặc mất kết nối vẫn giữ nguyên trạng thái **chưa được xác nhận**. Điều đó không có nghĩa
là các ứng dụng đã dừng, và nó không kích hoạt phương án dự phòng buộc dừng theo
tên ứng dụng thuần, cổng hoặc thư mục.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Phản hồi bao gồm `stopOperation`: định danh, pha, ý định đã cam kết,
kết quả theo từng nút và các lý do chẩn đoán. Console sử dụng cùng trạng thái đã lưu trữ bền vững đó,
kể cả sau khi tải lại trang hoặc backend. Một thao tác dừng thất bại vẫn giữ lại các tài nguyên cần thiết
để đối soát; hãy hoàn tất nó trước khi bắt đầu triển khai mới. Mọi thao tác dừng của người dùng đều
ghi nhận thành công hoặc thất bại vào nhật ký kiểm toán.

### Khôi phục các ứng dụng đã cài đặt {#resume-installed-applications}

Sau khi người vận hành xác nhận một thao tác dừng đã ký, controller được bầu chọn có thể khôi phục đúng các ứng dụng đã cài đặt đó trên các nút gốc của chúng. Chọn **Resume installed apps** trong Console hoặc chạy:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Mỗi nút phải vẫn đang được liên kết với stack nguồn và giữ nguyên các thế hệ tiến trình đã dừng cũng như các artifact phát hành đã xác minh. Thao tác dừng phải xác định chính xác thao tác của từng nút và không được xóa bất kỳ container nào. Vị trí đặt thay đổi, thiếu năng lực của owner, biên nhận cũ không có ID thao tác của nút hoặc thiếu bản cài đặt sẽ ngăn quá trình khôi phục. Hãy rà soát một thao tác dừng mới để thay thế biên nhận cũ hơn. Dùng quy trình triển khai khi ứng dụng cần bản phát hành hoặc cấu hình khác.

Process owner ràng buộc thế hệ ứng dụng, cấu hình khởi chạy, manifest, gói lưu trữ và cây thư mục đã cài đặt tại thời điểm khởi chạy đã xác minh. Chỉ riêng việc nâng cấp backend không thể tái dựng bằng chứng này cho một owner cũ. Các ứng dụng Node cổ điển phải xác nhận trạng thái sẵn sàng qua IPC trong vòng 30 giây (ví dụ: `process.send?.("ready")`).

Quá trình chuẩn bị kiểm tra mọi nút trước lần khởi chạy đầu tiên. Mỗi owner khôi phục các ứng dụng của mình theo thứ tự phụ thuộc. Một nút chỉ xác nhận thành công sau khi quan sát thấy tất cả chúng đều trực tuyến. Kết quả xác định rõ thao tác, từng nút riêng lẻ, các ứng dụng đã quan sát, thời gian và lý do thất bại. Xác nhận bị thất lạc sẽ kích hoạt việc đọc biên nhận bền vững của nút. Controller dừng điều phối ngay tại nút đích đầu tiên có trạng thái không chắc chắn. CLI trả về mã thoát khác không đối với kết quả một phần hoặc chưa được xác nhận.

Dùng lệnh trạng thái stack để kiểm tra `resumeOperation` đã lưu trữ bền vững sau khi mất kết nối. Một kết quả quan sát mô tả trạng thái các ứng dụng tại đúng thời điểm đó. Để biết tình trạng hiện tại, hãy kiểm tra các vị trí đặt trực tiếp và chẩn đoán ứng dụng của stack. Sau một lần khởi động một phần, hãy kiểm tra các nút bị ảnh hưởng, sau đó rà soát và hoàn tất một thao tác dừng mới trước khi thử khôi phục lần nữa. Quá trình khôi phục giữ nguyên chính sách tự động khởi động đã bị vô hiệu hóa trước đó.

### Các cấp phát hiện có và triển khai cuốn chiếu {#existing-allocations-and-rollout}

Các cấu hình nút được sinh ra mang `managedOrigin: { project, stack }` và
`infrastructureOwnership: 'controller'`. Stack nguồn sở hữu việc cấp phát tài nguyên và
di trú; cấp phát cục bộ được sinh ra sử dụng các kết nối đã phân giải tường minh và
khởi động ứng dụng mà không tự tạo thêm một stack hạ tầng khác. Xem
[quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership). Cả
thao tác dừng từ controller từ xa lẫn thao tác dừng trực tiếp stack cục bộ được sinh ra đó đều dùng
cùng một giao thức ràng buộc nguồn, bao gồm cả hạ tầng của nó. Việc xuất bản giữ nguyên
liên kết và từ chối ghi đè lên một cấp phát thuộc sở hữu của stack khác.
Một cấp phát chưa liên kết hiện có đòi hỏi một quá trình di trú tường minh được kiểm chứng bằng bằng chứng;
một controller mới không bao giờ đoán quyền sở hữu dựa trên tên dự án. Các owner và nút cũ
chưa có giao thức này phải được nâng cấp trước khi có thể dùng tính năng dừng từ xa có xác nhận.
Một nút nhận phải xác nhận tường minh `keepInfrastructure: true` trong
danh mục/kế hoạch và biên nhận của nó đối với thao tác chỉ dừng ứng dụng. Một nút nhận kế thừa
bỏ qua trường này sẽ bị từ chối trong giai đoạn chuẩn bị, trước khi bất kỳ nút nào bị dừng;
controller không bao giờ âm thầm thay thế bằng thao tác dừng toàn phần. Đây là điều kiện tiên quyết để kích hoạt,
không phải chế độ tương thích tự động.

Không gian tên kế thừa `project/deployed/app` vẫn hỗ trợ một stack nguồn cho mỗi
dự án trên một nút. Các stack nguồn đồng thời trên cùng một nút cần mô hình
cấp phát chuẩn hóa trong [G09](./release-readiness.md); trong thời gian đó, xung đột sẽ bị từ chối.
Các đích triển khai được ghi nhận bền vững trước khi công việc từ xa bắt đầu. Lệnh dừng hợp nhất
nhật ký đó với khai báo hiện tại và giữ lại các đích đã bị gỡ bỏ qua các lần
khởi động lại controller; các nghĩa vụ chỉ được xóa sau khi có đầy đủ mọi biên nhận và
phiên bản nhật ký khớp nhau. Ngay cả thay đổi từ khai báo từ xa sang cục bộ cũng không xóa bỏ
các nghĩa vụ từ xa. Các bản triển khai được thực hiện trước khi nhật ký này tồn tại đòi hỏi một
danh mục ban đầu đã được kiểm toán; các nguồn lịch sử không khả dụng vẫn được ghi nhận rõ là khoảng trống.
Danh mục Docker phải đọc được trên mọi nút tham gia; một Docker daemon không khả dụng
không được diễn giải là danh mục rỗng. Những ranh giới này giữ cho
cổng vòng đời đầy đủ luôn mở cho đến khi quá trình di trú cấp phát và nghiệm thu toàn cụm đạt yêu cầu.
