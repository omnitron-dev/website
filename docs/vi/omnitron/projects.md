---
id: "vi/omnitron/projects"
slug: "/vi/docs/omnitron/projects"
title: "Dự án và stack"
description: "Tạo hoặc đăng ký các dự án Xec và Kysera, vận hành các lệnh chạy một lần và giám sát ứng dụng trong các môi trường được đặt tên."
locale: "vi"
canonicalId: "omnitron/projects"
canonicalSha256: "771661463b5c590e"
---

# Dự án và stack {#projects-and-stacks}

Đăng ký kho lưu trữ một lần duy nhất. Một dự án sở hữu các ứng dụng và thư viện nội bộ của nó;
một stack chọn lọc các ứng dụng, hạ tầng và vị trí triển khai cho một môi trường được đặt tên.
`local`, `test`, `stage` và `prod` là các tên stack thông thường, không phải các dự án riêng biệt.
Một stack có thể chạy trên một máy hoặc trải dài trên nhiều node, kết hợp các tiến trình, container
và các dịch vụ bên ngoài được cấu hình tường minh.

| Ranh giới | Sở hữu | Không ngụ ý |
| --- | --- | --- |
| Dự án | Kho lưu trữ, định nghĩa ứng dụng, thư viện nội bộ, cấu hình stack | Một máy chủ hay một môi trường duy nhất |
| Stack | Lựa chọn ứng dụng, ghi đè dịch vụ, các node, chính sách triển khai | Một dự án mới hay một bản sao mã nguồn |
| Vị trí triển khai | Một ứng dụng/dịch vụ cụ thể trên một node vật lý | Quyền sở hữu toàn bộ stack |
| Kết nối dịch vụ | Điểm đích và thông tin xác thực tường minh của bên tiêu thụ | Quyền triển khai hoặc dừng bên cung cấp |

Giữ mã nguồn nội bộ dùng chung trong các package của workspace. Tải các thư viện được đánh phiên bản độc lập
từ [registry package Omnitron](../getting-started/package-registry.md) và khóa phiên bản của chúng. Một bản checkout phát triển là một ghi đè
cục bộ tường minh, không phải một phụ thuộc production trỏ vào hệ thống tệp của kho lưu trữ khác.

## Chọn dự án dựa trên khối lượng công việc {#choose-a-project}

Omnitron 0.4.15 cung cấp các lựa chọn độc lập cho tự động hóa, lưu trữ và giám sát trong **Projects → Create project**. Chọn một tác vụ bên dưới để xem lệnh CLI tương ứng. Chạy từng ví dụ trong một thư mục trống riêng biệt.

:::tabs{label="Chọn một dự án độc lập"}
:::tab{label="Xec" value="xec"}
Sử dụng Xec để kiểm tra kho lưu trữ theo yêu cầu. Mẫu khởi tạo chỉ có một phụ thuộc runtime là `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Lệnh này kiểm tra các chương trình được tạo bằng Node, in ra tên các tệp và thoát. Mở rộng `starter-task.js` với công việc mà bước kiểm tra của bạn cần thực hiện.
:::
:::tab{label="Kysera" value="kysera"}
Sử dụng Kysera khi một script cần lưu trữ và truy xuất dữ liệu. SQLite cho phép bạn thử nghiệm toàn bộ luồng ngay trên máy của mình.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Lệnh này tạo `starter_events` trong `starter.sqlite`, chèn một sự kiện thông qua Kysera executor và đọc lại theo ID của sự kiện đó. Đối với cơ sở dữ liệu PostgreSQL hoặc MySQL hiện có, hãy chọn `--database postgresql` hoặc `--database mysql` khi khởi tạo và cung cấp `PROJECT_OBSERVATIONS_DATABASE_URL` khi chạy lệnh. Hãy sử dụng một cơ sở dữ liệu nơi ví dụ được phép tạo bảng và ghi một dòng dữ liệu.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Kết hợp cả hai cho một tác vụ cần để lại kết quả bền vững, chẳng hạn như ghi lại kết quả của một lần kiểm tra cục bộ.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec kiểm tra các chương trình và gọi lệnh dữ liệu. Kết quả đầu ra bao gồm ID sự kiện đã lưu. Mỗi lần gọi mới sẽ ghi một dòng dữ liệu. Manifest bao gồm Xec, Kysera executor, Kysely và driver SQLite. Hãy thêm các truy vấn báo cáo và lịch chạy khi khối lượng công việc yêu cầu.
:::
:::

Mỗi ví dụ chạy cho đến khi hoàn tất và không khai báo stack nào. Nếu một tiến trình cần duy trì hoạt động trực tuyến, hãy chọn `--service node` cho một worker thông thường hoặc `--service titan` cho vòng đời ứng dụng của Titan. Khi đó, Omnitron sẽ khai báo một stack `dev` và theo dõi trạng thái sẵn sàng của worker. Bạn có thể kết hợp bất kỳ tùy chọn dịch vụ nào với cùng các lựa chọn tự động hóa và lưu trữ trên.

Để vận hành tác vụ thông qua controller, hãy tạo định nghĩa của tác vụ trong thư mục dự án bằng `npm run --silent pipeline`. Tệp README được tạo sẽ hướng dẫn bạn qua các bước kiểm tra, lưu, xem xét và khởi chạy đúng định nghĩa đó. Lần chạy và kết quả đầu ra của tác vụ sẽ xuất hiện trong mục **Pipelines** thuộc workspace hệ thống. Bước xem xét sẽ ghim đồ thị thực thi và thư mục làm việc. Quá trình thực thi sử dụng mã nguồn và các phụ thuộc hiện có tại đó khi lần chạy bắt đầu.

[Buổi phỏng vấn Studio](./studio.md#try-agent-studio) cung cấp cách tiếp cận có hướng dẫn để chọn các năng lực tương tự và kiểm tra tác động của chúng trước khi tạo tệp.

## Đưa một dự án Xec hoặc Kysera hiện có vào quản lý {#bring-an-existing-project}

Từ kho lưu trữ hoặc thành viên workspace bạn muốn quản lý, hãy kiểm tra các khai báo package được phát hiện, tạo cấu hình, sau đó đăng ký thư mục.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Bản xem trước đọc các package manifest và các thành viên workspace npm, Yarn hoặc pnpm đã khai báo. Thao tác ghi chỉ thêm `omnitron.config.ts` với `apps` và `stacks` trống. Các script, phụ thuộc, lockfile và cơ sở dữ liệu hiện có của bạn vẫn giữ nguyên vòng đời hiện tại. Nếu kho lưu trữ đã có cấu hình, hãy xem xét lại và đi thẳng đến bước đăng ký.

## Bắt đầu với một cấu hình duy nhất {#start-with-one-configuration}

Định nghĩa các ứng dụng một lần trong tệp `omnitron.config.ts` gốc và mô tả các môi trường
trong map `stacks` của tệp đó. Đăng ký thư mục gốc, sau đó sử dụng cùng một định danh dự án ở mọi nơi:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Xem [cấu hình](./configuration.md), [ghi đè hạ tầng](./infrastructure.md#stack-level-overrides)
và [phê duyệt phát hành](./releases.md). Việc thăng cấp một bản phát hành không tạo ra một dự án khác.

## Kết hợp cấu hình trong một kho lưu trữ lớn {#compose-configurations-in-a-large-repository}

Một thư mục cấu hình được bảo trì độc lập bên trong cùng một kho lưu trữ có thể
đóng góp các stack cho dự án sở hữu nó. Thư mục này vẫn là một nguồn cấu hình, không phải một
workspace khác trong menu dự án. Mọi stack nguồn đều nhận một tên tường minh, duy nhất trong
dự án sở hữu:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console cung cấp thao tác tương tự thông qua **Projects → Import stacks**. Thư mục
phải phân giải nằm bên trong kho lưu trữ đã đăng ký; symlink không thể thoát ra khỏi ranh giới đó.
Hãy ánh xạ toàn bộ các stack nguồn đã cấu hình và do người dùng tạo. Xung đột tên sẽ bị từ chối.
Cấu hình là mã dự án có thể thực thi: việc nhập cấu hình là thao tác dành cho quản trị viên.

Một lệnh `project add` mới cho thư mục đã thuộc quyền sở hữu của một dự án đã đăng ký sẽ bị từ chối
kèm hướng dẫn nhập các stack của thư mục đó. Phần cài đặt dự án hiển thị các nguồn cấu hình;
điều hướng vẫn là **project → stack**.

## Hợp nhất đăng ký cũ hơn mà không làm gián đoạn ứng dụng {#consolidate-an-older-registration-without-interrupting-applications}

Nếu một thư mục con của kho lưu trữ trước đây đã được đăng ký dưới tên `sample-research`, hãy gắn
định danh runtime hiện có của nó một cách tường minh:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Thao tác này xóa bỏ dự án danh mục riêng biệt một cách nguyên tử và gán cấu hình của nó
cho `sample`. Nó không dừng, khởi động lại hay đổi tên các tiến trình. Các thiết lập tự động khởi động, secret,
checkpoint, định danh log/metric và các đăng ký thử nghiệm hiện có vẫn giữ nguyên
namespace gốc của chúng. Các thao tác stack trên CLI phân giải tên công khai về các namespace đó.
`omnitron logs sample/research/api` phân giải cùng một ứng dụng như tên gọi cũ của nó.
Công cụ chẩn đoán tiến trình cấp thấp vẫn có thể hiển thị tên runtime được giữ lại.

Log và metric ở phạm vi toàn dự án bao gồm các nguồn cấu hình thuộc quyền sở hữu; việc chọn một
stack sẽ thu hẹp phạm vi về nguồn đó. Console khôi phục lựa chọn đã lưu của đăng ký trước đây
bên trong dự án sở hữu. Bản đồ hạ tầng cũng sử dụng cùng quyền sở hữu này.

RPC yêu cầu `expectedRevision`; CLI và Console cung cấp phiên bản danh mục mà chúng
đã đọc. Một thay đổi đồng thời sẽ từ chối thao tác thay vì ghi đè lên nó. Quyền sở hữu cấu hình
và việc xóa hàng dự án cũ được commit cùng nhau trong SQLite với độ bền
đồng bộ FULL. Quá trình khôi phục và liệt kê sao lưu cơ sở dữ liệu đều bao gồm mọi nguồn.

Để hoàn tác chỉ riêng thay đổi quyền sở hữu mà không khôi phục ngược lịch sử mới hơn:

```bash
omnitron project configuration detach sample research
```

Thao tác này khôi phục đăng ký độc lập trước đây và bảo toàn trạng thái runtime của nó.
Không khôi phục một cơ sở dữ liệu daemon cũ hoàn chỉnh đè lên dữ liệu đo từ xa mới hơn để hoàn tác một lần nhập.
Một dự án sở hữu có các cấu hình đã nhập không thể bị xóa cho đến khi các cấu hình đó được tách ra.

## Tái sử dụng dịch vụ xuyên ranh giới dự án {#reuse-a-service-across-project-boundaries}

Một dự án tiêu thụ không nhập cấu hình của bên cung cấp hay chia sẻ vòng đời với bên cung cấp.
Hãy khai báo một điểm đích bên ngoài bằng `serviceOverrides.external` của stack; liên kết
thông tin xác thực của bên tiêu thụ thông qua các tiện ích quản lý secret của dự án. Bên cung cấp vẫn chịu
trách nhiệm cho việc triển khai, dữ liệu và tính sẵn sàng của mình. Việc dừng bên tiêu thụ không được
làm dừng bên cung cấp hoặc xóa dữ liệu của bên cung cấp. Sử dụng thông tin xác thực riêng biệt, theo nguyên tắc đặc quyền tối thiểu cho
từng stack tiêu thụ, cùng với phiên bản API/giao thức tường minh và chính sách tương thích.

Hiện tại các kết nối này là các endpoint tường minh. Ghi đè bên ngoài sẽ vô hiệu hóa việc cấp phát
cục bộ cho dịch vụ đó; sơ đồ topology báo cáo bằng chứng cấu hình, không phải bằng chứng
về lưu lượng thực tế hay trạng thái hoạt động. Khám phá hợp đồng xuyên dự án, tự động chọn bên cung cấp
và triển khai có nhận thức về bên tiêu thụ là các năng lực control-plane trong tương lai, không phải
các quyền được ngụ ý bởi một endpoint hay một tên hiển thị dùng chung.

Xem [workspace topology](./topology.md) và
[hợp đồng control-plane có khả năng phục hồi](./resilient-control-plane.md) để nắm rõ sự phân biệt
giữa vị trí triển khai mong muốn, trạng thái quan sát được và thực thi đã được phê duyệt.


## Xác minh khởi động stack độc lập {#verify-a-standalone-stack-start}

Để giữ một stack cục bộ chạy trên mã nguồn đã được rà soát trong khi bản checkout của lập trình viên thay đổi,
hãy [chuẩn bị và chọn một bản phát hành cục bộ](./releases.md#pin-a-local-stack). Ghi nhận
lựa chọn cho từng stack. Các thư mục làm việc và dữ liệu bền vững của stack vẫn
gắn với dự án đã đăng ký.
Đường dẫn checkout không phải là bằng chứng của chế độ phát triển: hãy kiểm tra định danh bản phát hành của
ứng dụng đang chạy. Xem [chế độ phát triển và bản phát hành đã chọn](./releases.md#development-mode-and-a-selected-release)
để biết ranh giới lựa chọn trên toàn stack hiện tại và hành vi HMR.

Trước khi khởi động một stack cục bộ, hãy mở **Stacks → Diagnose** hoặc chạy
`omnitron stack diagnose sample local`. Kiểm tra chỉ đọc này cho biết thành phần nào quản lý
từng dịch vụ và những điều kiện tiên quyết nào có thể được xác minh khi các ứng dụng đang dừng.

Khi bạn dự định khởi động stack, hãy chạy `omnitron --json stack start sample local`.
Kiểm tra mã thoát, `data.outcome`, cùng các số đếm `data.online` và `data.total`.
Một lần khởi động thành công một phần sẽ trả về mã thoát 1. Nếu kết nối bị ngắt, hãy đọc trạng thái hiện tại
trước khi gửi một yêu cầu khởi động khác.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Mở mục **Applications** của stack trong Console hoặc đọc các hàng **Apps**
trong trạng thái CLI. **Process** và **Health** là các cột riêng biệt: các tiến trình đang trực tuyến
có thể đã thất bại ở các kiểm tra miền nghiệp vụ. Bản tóm tắt tình trạng stack xác định các cảnh báo,
lỗi và quan sát bị thiếu; phần chi tiết giữ lại thông tin ứng dụng và node.
**Start prerequisites** kiểm tra cấu hình và việc cấp phát mà không khởi động
bất kỳ thành phần nào. Xem [các chỉ số tiến trình và tình trạng](./diagnostics.md#process-health-and-start-prerequisites).

Các triển khai độc lập sử dụng quy trình khởi động thông thường. Trên một cụm HA đã đăng ký,
người vận hành đang khôi phục một bản cài đặt đã dừng trước đó có thể
[tiếp tục chạy bản phát hành đã xác minh của cụm](#resume-installed-applications).

## Dừng stack đã xác nhận {#confirmed-stack-stops}

Trong Console, hãy chọn **Review stop…** trên thẻ stack hoặc trang chi tiết của stack đó. Bản kiểm kê chỉ đọc tương tự cũng có sẵn cho người xem thông qua lệnh `omnitron --json stack stop <project> <stack> --dry-run`. Mỗi hàng xác định rõ node, thông tin đăng ký runtime, các ứng dụng và các container. Owner không khả dụng hoặc liên kết nguồn bị thiếu sẽ hiển thị kèm lý do và ngăn việc xác nhận. Việc mở hoặc đóng màn hình xem xét không làm thay đổi chế độ tự động khôi phục hay tạo thao tác dừng.

Hãy chọn dừng **ứng dụng và hạ tầng** (mặc định) hoặc **chỉ dừng ứng dụng**, giữ lại các container của stack. Đối với tùy chọn thứ hai, hãy dùng `--keep-infrastructure` trong cả bước xem xét và bước thực thi:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Người vận hành có thể xác nhận bản kiểm kê đã xem xét trong Console. Để tự động hóa, hãy truyền `data.digest` trả về vào cùng lệnh đó với `--review <digest>`.
Quản trị viên cục bộ đang chuẩn bị chuyển đổi runtime nguội cũng có thể truyền `--for-runtime <artifact>` (giữ lại hạ tầng nguội và giữ bản sao lưu) và `--backup-window-minutes <1-60>` (mặc định `15`).
Digest gắn kết chế độ đã chọn cũng như bản kiểm kê ứng dụng/tài nguyên.
Việc thay đổi chế độ, thế hệ tiến trình, phân bổ hoặc danh sách tài nguyên đều yêu cầu xem xét lại từ đầu.
Mã thoát khác 0 và digest bằng null có nghĩa là không thể xác minh toàn bộ tác động.
Sau khi bị rớt mạng không rõ trạng thái, hãy kiểm tra trạng thái dừng chung, cục bộ hoặc `--keep-infrastructure` bằng `omnitron stack status <project> <stack>` (kiểm tra `stopOperation`).
Đối với các lần dừng **toàn phần** từ xa (không có `--keep-infrastructure`), hãy xác nhận trạng thái bằng `omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>`;
đối với các bản phát hành bất biến đã chọn trên các máy nhận đã đăng ký, hãy xác nhận quá trình khởi chạy bằng `omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>`
(xem [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` chuẩn bị một kế hoạch đã kiểm tra quyền sở hữu trên **mọi node tham gia trước khi gửi bất kỳ lệnh dừng nào**. Mỗi node ghi nhận một định danh thao tác vào nhật ký SQLite riêng của nó, các thế hệ ứng dụng hiện tại và các ID container Docker bất biến. Kế hoạch sẽ hết hạn sau mười phút nếu chưa thực thi.
Quá trình chuẩn bị không dừng ứng dụng hoặc xóa container.

Sau khi được chấp nhận, controller sẽ vô hiệu hóa bền vững cơ chế tự động khôi phục stack. Process owner lưu bền vững một hàng rào thực thi riêng biệt trước khi chấm dứt bất kỳ tiến trình nào. Hàng rào đó cũng từ chối các lần khởi động lại từ watcher, mở rộng quy mô và khởi động khôi phục tự động. Chỉ một lệnh khởi động stack mới một cách tường minh mới có thể gỡ bỏ nó sau khi lần dừng trước đó đã được xác nhận.

Ở chế độ mặc định, các ứng dụng sẽ kết thúc trước hạ tầng của chúng. Quá trình đối soát hạ tầng và cấp phát đã được tiếp nhận sẽ được rút cạn trước khi gỡ bỏ container một cách nhẹ nhàng. Các volume Docker được giữ lại. Nếu tiến trình thoát thất bại, việc gỡ bỏ hạ tầng trên node đó sẽ bị ngăn lại.

Với `--keep-infrastructure`, việc kết thúc ứng dụng và hàng rào thực thi của nó vẫn giữ nguyên, nhưng các container hiện có, quyền sở hữu hạ tầng và bản kiểm kê đích từ xa được giữ lại. Bản phát hành đã chọn không thay đổi. Cơ chế tự động khôi phục ứng dụng bị vô hiệu hóa ở cả hai chế độ: việc giữ lại container không kích hoạt lại ứng dụng sau khi backend hoặc owner khởi động lại. Hãy dùng lệnh khởi động stack tường minh khi bảo trì hoàn tất. Do đó, một stack ứng dụng đã dừng vẫn có thể có hạ tầng đang chạy; hãy kiểm tra riêng `stack runtime` và các chẩn đoán hạ tầng. Các stack khác và kết nối RPC của node vẫn khả dụng.

Node chỉ trả về biên nhận bền vững sau khi việc chấm dứt tiến trình, thu hồi các dịch vụ RPC và kết quả hạ tầng được yêu cầu đã được xác nhận: không còn container đối với dừng toàn phần, hoặc giữ nguyên đúng các ID container đối với dừng chỉ ứng dụng.
Nếu danh sách kiểm kê container được giữ lại bị thay đổi, thao tác sẽ ở trạng thái chưa xác nhận. Việc thử lại một định danh thao tác sẽ đối soát lại biên nhận của nó; biên nhận cũ không thể xác nhận cho một thế hệ ứng dụng sau này. Hết thời gian chờ hoặc mất kết nối vẫn được coi là **chưa xác nhận**. Điều đó không có nghĩa là các ứng dụng đã dừng, và nó không kích hoạt cơ chế dự phòng để tắt tiến trình chỉ dựa theo tên ứng dụng trần, cổng hoặc thư mục.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Phản hồi bao gồm `stopOperation`: định danh, giai đoạn, ý định đã cam kết, kết quả trên từng node và lý do chẩn đoán. Console sử dụng cùng trạng thái đã lưu bền vững đó, kể cả sau khi tải lại trang hoặc backend. Một lần dừng thất bại vẫn giữ lại các tài nguyên cần thiết cho việc đối soát; hãy hoàn tất nó trước khi bắt đầu một đợt triển khai mới. Mọi thao tác dừng của người dùng đều ghi lại kết quả thành công hoặc thất bại vào nhật ký kiểm toán.

### Khôi phục các ứng dụng đã cài đặt {#resume-installed-applications}

Sau khi người vận hành xác nhận một lần dừng đã ký, controller được bầu có thể khôi phục chính các ứng dụng đã cài đặt đó trên các node ban đầu của chúng. Hãy sử dụng **Resume installed apps** trong Console hoặc chạy:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Mỗi node vẫn phải được liên kết với stack nguồn và giữ lại các thế hệ tiến trình đã dừng cùng các artifact phát hành đã được xác minh. Lần dừng phải xác định chính xác thao tác của từng node và không được xóa bất kỳ container nào. Vị trí đặt thay đổi, thiếu khả năng của owner, biên nhận cũ không có ID thao tác node hoặc thiếu bản cài đặt sẽ ngăn việc khôi phục. Hãy xem xét một lần dừng mới để thay thế biên nhận cũ hơn. Sử dụng quy trình triển khai khi một ứng dụng cần bản phát hành hoặc cấu hình khác.

Process owner liên kết thế hệ ứng dụng, cấu hình khởi chạy, manifest, tệp lưu trữ và cây thư mục đã cài đặt tại thời điểm khởi chạy đã xác minh. Chỉ nâng cấp backend thôi không thể tái tạo bằng chứng này cho một owner cũ. Các ứng dụng Node cổ điển phải xác nhận trạng thái sẵn sàng qua IPC trong vòng 30 giây (ví dụ: `process.send?.("ready")`).

Bước chuẩn bị kiểm tra mọi node trước lần khởi chạy đầu tiên. Mỗi owner khôi phục các ứng dụng của mình theo thứ tự phụ thuộc. Một node chỉ xác nhận thành công sau khi quan sát thấy tất cả chúng đều trực tuyến. Kết quả xác định thao tác, từng node riêng lẻ, các ứng dụng đã quan sát, thời gian và lý do thất bại. Khi mất tín hiệu xác nhận, hệ thống sẽ kích hoạt việc đọc biên nhận bền vững của node. Controller dừng điều phối ngay tại mục tiêu đầu tiên không chắc chắn. CLI trả về mã thoát khác 0 cho kết quả một phần hoặc chưa được xác nhận.

Hãy dùng lệnh kiểm tra trạng thái stack để xem `resumeOperation` đã lưu bền vững sau khi mất kết nối. Một quan sát mô tả trạng thái các ứng dụng tại thời điểm đó. Để biết tình trạng sức khỏe hiện tại, hãy kiểm tra các vị trí đặt trực tiếp và chẩn đoán ứng dụng của stack. Sau một lần khởi động một phần, hãy kiểm tra các node bị ảnh hưởng, sau đó xem xét và hoàn tất một lần dừng mới trước khi thử khôi phục lại. Việc khôi phục vẫn giữ nguyên chính sách tự động khởi động đã bị vô hiệu hóa trước đó.

### Các phân bổ hiện có và quá trình triển khai {#existing-allocations-and-rollout}

Các cấu hình node được tạo mang theo `managedOrigin: { project, stack }` và `infrastructureOwnership: 'controller'`. Stack nguồn sở hữu việc cấp phát và di trú; phân bổ cục bộ được tạo sử dụng các kết nối đã phân giải tường minh và khởi động các ứng dụng mà không tạo ra một stack hạ tầng khác. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership). Cả lệnh dừng từ controller từ xa và lệnh dừng trực tiếp đối với stack cục bộ được tạo đó đều sử dụng cùng một giao thức gắn kết với nguồn, bao gồm cả hạ tầng của nó. Quá trình xuất bản bảo toàn liên kết này và từ chối ghi đè lên một phân bổ thuộc sở hữu của stack khác.
Một phân bổ chưa liên kết hiện có đòi hỏi phải di trú tường minh có kiểm tra bằng chứng; một controller mới không bao giờ đoán quyền sở hữu dựa trên tên dự án. Các owner và node cũ chưa có giao thức này phải được nâng cấp trước khi tính năng dừng từ xa có xác nhận khả dụng. Một máy nhận phải xác nhận tường minh `keepInfrastructure: true` trong bản kiểm kê/kế hoạch và biên nhận của nó cho thao tác chỉ dừng ứng dụng. Máy nhận đời cũ bỏ qua trường này sẽ bị từ chối ngay trong bước chuẩn bị, trước khi bất kỳ node nào bị dừng; controller không bao giờ âm thầm thay thế bằng lệnh dừng toàn phần. Đây là điều kiện tiên quyết để kích hoạt, không phải chế độ tương thích tự động.

Không gian tên cũ `project/deployed/app` vẫn hỗ trợ một stack nguồn cho mỗi dự án trên một node. Nhiều stack nguồn chạy đồng thời trên cùng một node cần mô hình phân bổ chuẩn hóa trong [G09](./release-readiness.md); trong thời gian chờ đợi, mọi xung đột sẽ bị từ chối.
Các đích triển khai được ghi lại bền vững trước khi tác vụ từ xa bắt đầu. Thao tác dừng hợp nhất nhật ký đó với khai báo hiện tại và giữ lại các đích đã bị xóa qua các lần khởi động lại controller; các nghĩa vụ chỉ được xóa bỏ sau khi có đầy đủ mọi biên nhận và một bản sửa đổi nhật ký khớp nhau. Ngay cả việc thay đổi từ khai báo từ xa sang cục bộ cũng không xóa bỏ các nghĩa vụ từ xa. Các đợt triển khai được thực hiện trước khi nhật ký này tồn tại đòi hỏi một bản kiểm kê ban đầu đã được kiểm toán; các nguồn lịch sử không khả dụng vẫn được ghi nhận rõ ràng là khoảng trống.
Bản kiểm kê Docker phải đọc được trên mọi node tham gia; một Docker daemon không khả dụng sẽ không bị diễn giải là bản kiểm kê rỗng. Đối với các stack từ xa trên các máy chủ Linux user-manager, `omnitron stack maintenance --user-hold` ghim chặt vào bản phát hành từ xa đã chọn của stack và máy nhận đã đăng ký (xem [phân phối hệ thống Linux](./cluster.md#linux-system-delivery)), và các đợt triển khai từ xa đã xác nhận trong kho lưu trữ riêng mặc định của controller sẽ tự động loại bỏ các tệp lưu trữ ứng dụng lỗi thời không còn được tham chiếu sau khi hai bản thay thế đã được xác nhận trong khi vẫn bảo toàn khả năng khôi phục (xem [loại bỏ tệp lưu trữ sau xác nhận](./releases.md#post-confirmation-archive-retirement)).
Những ranh giới này giữ cổng vòng đời đầy đủ ở trạng thái mở cho đến khi quá trình di trú phân bổ và nghiệm thu toàn cụm vượt qua.
