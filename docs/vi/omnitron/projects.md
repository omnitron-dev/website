---
id: "vi/omnitron/projects"
slug: "/vi/docs/omnitron/projects"
title: "Dự án và stack"
description: "Tạo hoặc đăng ký các dự án Xec và Kysera, vận hành các lệnh chạy một lần và giám sát ứng dụng trong các môi trường được đặt tên."
locale: "vi"
canonicalId: "omnitron/projects"
canonicalSha256: "c4dade65c1ca4ebd"
---

# Dự án và stack {#projects-and-stacks}

Đăng ký một repository một lần. Một dự án sở hữu các ứng dụng và thư viện nội bộ của nó;
một stack chọn các ứng dụng, hạ tầng và vị trí triển khai cho một môi trường được đặt tên.
`local`, `test`, `stage` và `prod` là các tên stack thông thường, không phải các dự án riêng biệt.
Một stack có thể chạy trên một máy hoặc trải rộng trên nhiều node, kết hợp các tiến trình, container
và các dịch vụ bên ngoài được cấu hình tường minh.

| Ranh giới | Sở hữu | Không ngụ ý |
| --- | --- | --- |
| Dự án | Repository, định nghĩa ứng dụng, thư viện nội bộ, cấu hình stack | Một máy chủ hoặc một môi trường |
| Stack | Lựa chọn ứng dụng, ghi đè dịch vụ, node, chính sách triển khai | Một dự án mới hoặc một bản sao mã nguồn |
| Vị trí triển khai | Một ứng dụng/dịch vụ cụ thể trên một node vật lý | Quyền sở hữu toàn bộ stack |
| Kết nối dịch vụ | Đích đến tường minh và thông tin xác thực của bên tiêu thụ | Quyền triển khai hoặc dừng bên cung cấp |

Giữ mã nội bộ dùng chung trong các workspace package. Tải các thư viện được đánh phiên bản độc lập
từ [registry gói Omnitron](../getting-started/package-registry.md) và khóa phiên bản của chúng. Một bản checkout phát triển là một ghi đè
cục bộ tường minh, không phải là một phụ thuộc production trỏ vào hệ thống tệp của repository khác.

## Chọn dự án từ khối lượng công việc {#choose-a-project}

Omnitron 0.4.15 cung cấp các lựa chọn độc lập cho tự động hóa, lưu trữ và giám sát trong **Projects → Create project**. Chọn một tác vụ bên dưới để xem lệnh CLI tương ứng. Chạy từng ví dụ trong thư mục trống riêng của nó.

:::tabs{label="Chọn một dự án độc lập"}
:::tab{label="Xec" value="xec"}
Sử dụng Xec cho một tác vụ kiểm tra repository theo yêu cầu. Mẫu khởi tạo có một phụ thuộc runtime duy nhất là `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Lệnh này kiểm tra các chương trình được tạo bằng Node, in ra tên tệp và thoát. Mở rộng `starter-task.js` với công việc mà tác vụ kiểm tra của bạn cần thực hiện.
:::
:::tab{label="Kysera" value="kysera"}
Sử dụng Kysera khi một script cần lưu trữ và truy xuất dữ liệu. SQLite cho phép bạn thử toàn bộ luồng ngay trên máy của mình.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Lệnh này tạo `starter_events` trong `starter.sqlite`, chèn một sự kiện thông qua trình thực thi Kysera và đọc lại theo ID của nó. Đối với cơ sở dữ liệu PostgreSQL hoặc MySQL hiện có, hãy chọn `--database postgresql` hoặc `--database mysql` khi tạo và cung cấp `PROJECT_OBSERVATIONS_DATABASE_URL` khi chạy lệnh. Sử dụng một cơ sở dữ liệu nơi ví dụ có thể tạo bảng và ghi một hàng.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Kết hợp cả hai cho một tác vụ phải để lại kết quả bền vững, chẳng hạn như ghi lại kết quả của một lần kiểm tra cục bộ.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec kiểm tra các chương trình và gọi lệnh dữ liệu. Đầu ra bao gồm ID sự kiện đã lưu. Mỗi lần gọi mới sẽ ghi một hàng. Manifest bao gồm Xec, trình thực thi Kysera, Kysely và driver SQLite. Thêm các truy vấn báo cáo và lịch chạy khi khối lượng công việc yêu cầu.
:::
:::

Mỗi ví dụ chạy đến khi hoàn tất và khai báo không có stack nào. Nếu một tiến trình cần duy trì trạng thái trực tuyến, hãy chọn `--service node` cho một worker thông thường hoặc `--service titan` cho vòng đời ứng dụng của Titan. Khi đó, Omnitron sẽ khai báo một stack `dev` và quan sát trạng thái sẵn sàng của worker. Bạn có thể kết hợp một trong hai dịch vụ này với cùng các lựa chọn tự động hóa và lưu trữ.

Để vận hành tác vụ thông qua controller, hãy tạo định nghĩa của nó trong thư mục dự án bằng `npm run --silent pipeline`. Tệp README được tạo sẽ hướng dẫn bạn kiểm tra, lưu, rà soát và khởi chạy chính xác định nghĩa đó. Lần chạy và đầu ra của nó xuất hiện dưới mục **Pipelines** trong không gian làm việc hệ thống. Bước rà soát sẽ ghim đồ thị và thư mục làm việc. Quá trình thực thi sử dụng mã nguồn và các phụ thuộc hiện có tại đó khi lần chạy bắt đầu.

[Phỏng vấn Studio](./studio.md#try-agent-studio) cung cấp một cách tiếp cận có hướng dẫn để chọn các khả năng tương tự và kiểm tra tác động của chúng trước khi tạo tệp.

## Đưa một dự án Xec hoặc Kysera hiện có vào quản lý {#bring-an-existing-project}

Từ repository hoặc thành viên workspace mà bạn muốn quản lý, hãy kiểm tra các khai báo package được phát hiện, tạo cấu hình, sau đó đăng ký thư mục.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Bản xem trước đọc các package manifest và các thành viên workspace npm, Yarn hoặc pnpm đã khai báo. Thao tác ghi chỉ thêm `omnitron.config.ts` với `apps` và `stacks` trống. Các script, phụ thuộc, tệp khóa và cơ sở dữ liệu hiện có của bạn vẫn giữ nguyên vòng đời hiện tại. Nếu repository đã có cấu hình, hãy rà soát nó và chuyển thẳng sang bước đăng ký.

## Bắt đầu với một cấu hình duy nhất {#start-with-one-configuration}

Định nghĩa các ứng dụng một lần trong `omnitron.config.ts` ở thư mục gốc và mô tả các môi trường
trong ánh xạ `stacks` của nó. Đăng ký thư mục gốc, sau đó sử dụng cùng một định danh dự án ở mọi nơi:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Xem [cấu hình](./configuration.md), [ghi đè hạ tầng](./infrastructure.md#stack-level-overrides)
và [xét duyệt bản phát hành](./releases.md). Việc thăng cấp một bản phát hành không tạo ra một dự án khác.

## Kết hợp cấu hình trong một repository lớn {#compose-configurations-in-a-large-repository}

Một thư mục cấu hình được duy trì độc lập bên trong cùng repository có thể
đóng góp các stack cho dự án sở hữu nó. Nó vẫn là một nguồn cấu hình, không phải một
workspace khác trong menu dự án. Mọi stack nguồn đều nhận được một tên tường minh, duy nhất trong
dự án sở hữu:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console cung cấp thao tác tương tự thông qua **Projects → Import stacks**. Thư mục
phải phân giải nằm bên trong repository đã đăng ký; symlink không thể thoát ra ngoài ranh giới đó.
Hãy ánh xạ tất cả các stack nguồn đã cấu hình và do người dùng tạo. Mọi xung đột tên sẽ bị từ chối.
Cấu hình là mã dự án có thể thực thi: việc nhập nó là một thao tác dành cho quản trị viên.

Một lệnh `project add` mới cho thư mục đã thuộc quyền sở hữu của một dự án đã đăng ký sẽ bị từ chối
kèm theo hướng dẫn nhập các stack của nó. Phần cài đặt dự án hiển thị các nguồn cấu hình;
cấu trúc điều hướng vẫn là **project → stack**.

## Hợp nhất một đăng ký cũ hơn mà không làm gián đoạn ứng dụng {#consolidate-an-older-registration-without-interrupting-applications}

Nếu một thư mục con của repository trước đây đã được đăng ký dưới tên `sample-research`, hãy gắn
định danh runtime hiện có của nó một cách tường minh:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Thao tác này xóa dự án danh mục riêng biệt một cách nguyên tử và gán cấu hình của nó
cho `sample`. Nó không dừng, khởi động lại hay đổi tên các tiến trình. Các thiết lập tự động khởi động, secret,
checkpoint, định danh log/metric và các đăng ký thử nghiệm hiện có vẫn giữ nguyên
namespace ban đầu. Các thao tác stack trên CLI sẽ phân giải tên công khai về các namespace đó.
`omnitron logs sample/research/api` phân giải cùng ứng dụng như tên cũ của nó.
Công cụ chẩn đoán tiến trình ở mức thấp vẫn có thể hiển thị tên runtime được giữ lại.

Log và metric trên toàn dự án bao gồm các nguồn cấu hình thuộc quyền sở hữu; việc chọn một
stack sẽ thu hẹp phạm vi về nguồn đó. Console khôi phục lựa chọn đã lưu của đăng ký trước đây
bên trong dự án sở hữu. Bản đồ hạ tầng cũng sử dụng cùng quyền sở hữu này.

RPC yêu cầu `expectedRevision`; CLI và Console cung cấp phiên bản danh mục mà chúng
đã đọc. Một thay đổi đồng thời sẽ làm thao tác bị từ chối thay vì ghi đè lên nó. Quyền sở hữu
cấu hình và việc xóa hàng dự án cũ được commit cùng nhau trong SQLite với độ bền
đồng bộ FULL. Quá trình khôi phục và liệt kê bản sao lưu cơ sở dữ liệu bao gồm mọi nguồn.

Để chỉ hoàn tác thay đổi quyền sở hữu mà không quay ngược lịch sử mới hơn:

```bash
omnitron project configuration detach sample research
```

Thao tác này khôi phục đăng ký độc lập trước đây và bảo toàn trạng thái runtime của nó.
Không khôi phục một cơ sở dữ liệu daemon cũ hoàn chỉnh đè lên dữ liệu telemetry mới hơn để hoàn tác một lần nhập.
Không thể xóa một dự án sở hữu có các cấu hình đã nhập cho đến khi chúng được tách ra.

## Tái sử dụng một dịch vụ qua ranh giới dự án {#reuse-a-service-across-project-boundaries}

Một dự án tiêu thụ không nhập cấu hình của bên cung cấp hay chia sẻ vòng đời của nó.
Hãy khai báo một đích bên ngoài bằng `serviceOverrides.external` của stack; ràng buộc
thông tin xác thực của bên tiêu thụ thông qua các cơ chế quản lý secret của dự án. Bên cung cấp vẫn
chịu trách nhiệm về việc triển khai, dữ liệu và tính sẵn sàng của mình. Việc dừng bên tiêu thụ không được phép
làm dừng bên cung cấp đó hoặc xóa dữ liệu của nó. Sử dụng thông tin xác thực riêng biệt với quyền tối thiểu cho
mỗi stack tiêu thụ, kèm theo phiên bản API/giao thức và chính sách tương thích tường minh.

Hiện nay các kết nối này là các endpoint tường minh. Một ghi đè bên ngoài sẽ vô hiệu hóa việc cấp phát cục bộ
dịch vụ đó; topology báo cáo bằng chứng cấu hình, không phải bằng chứng
về lưu lượng thực tế hay tình trạng hoạt động. Khám phá hợp đồng liên dự án, tự động chọn bên cung cấp
và triển khai có nhận thức về bên tiêu thụ là các khả năng của control-plane trong tương lai, không phải
các quyền được ngụ ý bởi một endpoint hoặc tên hiển thị dùng chung.

Xem [không gian làm việc topology](./topology.md) và
[hợp đồng control-plane bền bỉ](./resilient-control-plane.md) để nắm rõ sự khác biệt
giữa vị trí triển khai mong muốn, trạng thái quan sát được và quá trình thực thi được xét duyệt.


## Xác minh khởi động một stack độc lập {#verify-a-standalone-stack-start}

Để giữ một stack cục bộ trên mã đã được rà soát trong khi bản checkout của nhà phát triển thay đổi,
hãy [chuẩn bị và chọn một bản phát hành cục bộ](./releases.md#pin-a-local-stack). Ghi lại
lựa chọn cho từng stack. Các thư mục làm việc và dữ liệu bền vững của nó vẫn
gắn với dự án đã đăng ký.
Một đường dẫn checkout không phải là bằng chứng của chế độ phát triển: hãy kiểm tra định danh bản phát hành của
ứng dụng đang chạy. Xem [chế độ phát triển và bản phát hành được chọn](./releases.md#development-mode-and-a-selected-release)
để biết ranh giới lựa chọn trên toàn stack hiện tại và hành vi HMR.

Trước khi khởi động một stack cục bộ, hãy mở **Stacks → Diagnose** hoặc chạy
`omnitron stack diagnose sample local`. Kiểm tra chỉ đọc này cho biết ai quản lý
từng dịch vụ và các điều kiện tiên quyết nào có thể được xác minh trong khi các ứng dụng đang dừng.

Khi bạn dự định khởi động stack, hãy chạy `omnitron --json stack start sample local`.
Kiểm tra mã thoát, `data.outcome`, cũng như các bộ đếm `data.online` và `data.total`.
Một lần khởi động một phần sẽ trả về mã thoát 1. Nếu kết nối bị ngắt, hãy đọc trạng thái hiện tại
trước khi gửi một lệnh khởi động khác.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Mở phần **Applications** của stack trong Console hoặc đọc các hàng **Apps**
trong trạng thái CLI. **Process** và **Health** là các cột riêng biệt: các tiến trình đang trực tuyến
vẫn có thể không vượt qua các kiểm tra miền nghiệp vụ. Bản tóm tắt tình trạng stack xác định các cảnh báo,
lỗi và các quan sát bị thiếu; phần chi tiết giữ lại thông tin ứng dụng và node.
**Start prerequisites** kiểm tra cấu hình và việc cấp phát mà không khởi động
bất kỳ thứ gì. Xem [chỉ số tiến trình và tình trạng](./diagnostics.md#process-health-and-start-prerequisites).

Các triển khai độc lập sử dụng quy trình khởi động thông thường. Trên một cụm HA
đã được ghi danh, người vận hành đang khôi phục một bản cài đặt đã dừng trước đó có thể
[tiếp tục bản phát hành đã xác minh của nó](#resume-installed-applications).

## Dừng stack đã xác nhận {#confirmed-stack-stops}

Trong Console, chọn **Review stop…** trên thẻ stack hoặc trang chi tiết của stack đó. Bản kiểm kê chỉ đọc tương tự cũng khả dụng cho người xem qua lệnh
`omnitron --json stack stop <project> <stack> --dry-run`. Mỗi hàng xác định node, thông tin đăng ký runtime,
các ứng dụng và container. Một owner không khả dụng hoặc thiếu liên kết nguồn
sẽ hiển thị kèm lý do và ngăn việc xác nhận. Việc mở hoặc đóng màn hình xem xét
không làm thay đổi cơ chế tự động khôi phục hay tạo ra thao tác dừng.

Chọn dừng **ứng dụng và hạ tầng** (mặc định) hoặc
**chỉ ứng dụng**, giữ lại các container của stack. Với tùy chọn sau, hãy dùng
`--keep-infrastructure` trong cả bước xem xét lẫn thực thi:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Người vận hành có thể xác nhận bản kiểm kê đã xem xét trong Console. Để tự động hóa, hãy truyền
`data.digest` trả về vào cùng câu lệnh đó với `--review <digest>`.
Quản trị viên cục bộ khi chuẩn bị cho quá trình chuyển đổi runtime nguội cũng có thể truyền
`--for-runtime <artifact>` (giữ lại hạ tầng nguội và lưu giữ bản sao lưu)
và `--backup-window-minutes <1-60>` (mặc định `15`).
Digest ràng buộc chế độ đã chọn cũng như bản kiểm kê ứng dụng/tài nguyên.
Việc thay đổi chế độ, thế hệ tiến trình, phân bổ hoặc danh sách tài nguyên đều yêu cầu xem xét lại từ đầu.
Mã thoát khác 0 và digest null có nghĩa là không thể xác minh toàn bộ tác động.
Sau khi mất kết nối mạng không rõ trạng thái, hãy kiểm tra trạng thái đã xác nhận bằng
`omnitron stack confirm-stop` / `stack confirm-start` (xem [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` chuẩn bị một kế hoạch đã kiểm tra quyền sở hữu trên
**mọi node tham gia trước khi gửi bất kỳ lệnh dừng nào**. Mỗi node ghi nhận định danh thao tác
vào nhật ký SQLite riêng của mình, các thế hệ ứng dụng hiện tại và
các ID container Docker bất biến. Kế hoạch sẽ hết hạn sau mười phút nếu chưa thực thi.
Quá trình chuẩn bị không dừng ứng dụng hay xóa container.

Khi được chấp nhận, controller sẽ vô hiệu hóa bền vững cơ chế tự động khôi phục stack. Process
owner lưu trữ bền vững một hàng rào thực thi riêng trước khi chấm dứt bất kỳ tiến trình nào. Hàng rào đó
cũng từ chối các lượt khởi động lại của watcher, mở rộng quy mô và khởi động khôi phục tự động. Một lệnh
khởi động stack mới tường minh chỉ có thể gỡ bỏ hàng rào này sau khi thao tác dừng trước đó được xác nhận.

Ở chế độ mặc định, các ứng dụng sẽ dừng trước hạ tầng của chúng.
Quá trình đối soát hạ tầng và cấp phát đã được chấp nhận trước đó sẽ được xử lý dứt điểm trước khi
gỡ bỏ container một cách nhẹ nhàng. Các Docker volume được giữ lại. Nếu tiến trình thoát thất bại,
hạ tầng trên node đó sẽ không bị gỡ bỏ.

Với `--keep-infrastructure`, việc dừng ứng dụng và hàng rào thực thi của nó diễn ra
tương tự, nhưng các container hiện có, quyền sở hữu hạ tầng và bản kiểm kê đích từ xa
vẫn được giữ nguyên. Bản phát hành đã chọn không thay đổi. Cơ chế tự động khôi phục ứng dụng
bị vô hiệu hóa ở cả hai chế độ: việc giữ lại container không bật lại ứng dụng
sau khi backend hoặc owner khởi động lại. Hãy dùng lệnh khởi động stack tường minh khi bảo trì
hoàn tất. Do đó, một stack ứng dụng đã dừng vẫn có thể có hạ tầng đang chạy;
hãy kiểm tra riêng `stack runtime` và thông tin chẩn đoán hạ tầng. Các stack khác
và kết nối RPC của node vẫn khả dụng.

Node chỉ trả về biên nhận bền vững sau khi quá trình chấm dứt tiến trình, thu hồi các dịch vụ RPC
và kết quả hạ tầng theo yêu cầu đã được xác nhận: không còn container nào
đối với dừng toàn bộ, hoặc giữ nguyên đúng các ID container đối với dừng chỉ ứng dụng.
Nếu danh sách container được giữ lại bị thay đổi, thao tác sẽ ở trạng thái chưa xác nhận. Việc thử lại một định danh thao tác
sẽ đối soát biên nhận của nó; biên nhận cũ không thể xác nhận cho một thế hệ ứng dụng
về sau. Hết thời gian chờ hoặc mất kết nối vẫn ở trạng thái **chưa xác nhận**. Điều đó không có nghĩa
là các ứng dụng đã dừng, và cũng không kích hoạt cơ chế dự phòng để buộc dừng theo
tên ứng dụng thuần, cổng hay thư mục.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Phản hồi bao gồm `stopOperation`: định danh, giai đoạn, ý định đã cam kết,
kết quả trên từng node và lý do chẩn đoán. Console sử dụng cùng trạng thái đã lưu bền vững này,
kể cả sau khi tải lại trang hoặc backend. Một thao tác dừng thất bại sẽ giữ lại các tài nguyên cần thiết
để đối soát; hãy hoàn tất nó trước khi bắt đầu một đợt triển khai mới. Mọi thao tác dừng do người dùng thực hiện
đều ghi nhận thành công hoặc thất bại vào nhật ký kiểm toán.

### Khôi phục ứng dụng đã cài đặt {#resume-installed-applications}

Sau khi người vận hành xác nhận một thao tác dừng đã ký, controller được bầu có thể khôi phục chính các ứng dụng đã cài đặt đó trên các node ban đầu của chúng. Chọn **Resume installed apps** trong Console hoặc chạy:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Mỗi node phải vẫn còn được liên kết với stack nguồn, đồng thời giữ lại các thế hệ tiến trình đã dừng và các artifact phát hành đã được xác minh. Thao tác dừng phải xác định chính xác thao tác của từng node và không được xóa bất kỳ container nào. Vị trí đặt bị thay đổi, thiếu năng lực của owner, biên nhận cũ không có ID thao tác của node hoặc thiếu bản cài đặt sẽ ngăn quá trình khôi phục. Hãy xem xét một thao tác dừng mới để thay thế biên nhận cũ hơn. Sử dụng triển khai khi ứng dụng cần một bản phát hành hoặc cấu hình khác.

Process owner liên kết thế hệ ứng dụng, cấu hình khởi chạy, manifest, tệp lưu trữ và cây thư mục đã cài đặt tại thời điểm khởi chạy đã xác minh. Chỉ nâng cấp backend thôi không thể tái tạo bằng chứng này cho một owner cũ. Các ứng dụng Node cổ điển phải xác nhận trạng thái sẵn sàng qua IPC trong vòng 30 giây (ví dụ: `process.send?.("ready")`).

Quá trình chuẩn bị kiểm tra mọi node trước lần khởi chạy đầu tiên. Mỗi owner khôi phục các ứng dụng của mình theo thứ tự phụ thuộc. Một node chỉ xác nhận thành công sau khi quan sát thấy tất cả chúng đều trực tuyến. Kết quả xác định rõ thao tác, từng node riêng lẻ, các ứng dụng đã quan sát, thời gian và lý do thất bại. Khi mất xác nhận, hệ thống sẽ đọc biên nhận bền vững của node đó. Controller sẽ ngừng điều phối ngay khi gặp đích đầu tiên không chắc chắn. CLI trả về mã thoát khác 0 nếu kết quả chỉ đạt một phần hoặc chưa được xác nhận.

Dùng trạng thái stack để kiểm tra `resumeOperation` đã lưu bền vững sau khi mất kết nối. Một quan sát chỉ mô tả các ứng dụng tại thời điểm đó. Để xem tình trạng hiện tại, hãy kiểm tra các placement đang hoạt động và thông tin chẩn đoán ứng dụng của stack. Sau khi khởi động dở dang, hãy kiểm tra các node bị ảnh hưởng, sau đó xem xét và hoàn tất một thao tác dừng mới trước khi thử khôi phục lại. Quá trình khôi phục vẫn giữ nguyên chính sách tự động khởi động đã bị vô hiệu hóa trước đó.

### Các phân bổ hiện có và quá trình triển khai {#existing-allocations-and-rollout}

Các cấu hình node được tạo ra mang theo `managedOrigin: { project, stack }` và
`infrastructureOwnership: 'controller'`. Stack nguồn sở hữu việc cấp phát và
di chuyển; phân bổ cục bộ được tạo ra sử dụng các kết nối đã phân giải tường minh và
khởi động ứng dụng mà không tự tạo thêm một stack hạ tầng nào khác. Xem
[quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership). Cả
lệnh dừng từ controller từ xa lẫn lệnh dừng trực tiếp đối với stack cục bộ được tạo ra đó đều dùng
cùng một giao thức gắn với nguồn, bao gồm cả hạ tầng của nó. Quá trình phát hành bảo toàn
liên kết này và từ chối ghi đè lên phân bổ thuộc quyền sở hữu của stack khác.
Một phân bổ hiện có chưa được liên kết đòi hỏi quá trình di chuyển tường minh có kiểm tra bằng chứng;
một controller mới không bao giờ đoán quyền sở hữu từ tên dự án. Các owner và
node cũ thiếu giao thức này phải được nâng cấp trước khi có thể sử dụng tính năng dừng từ xa đã xác nhận.
Bên nhận phải xác nhận tường minh `keepInfrastructure: true` trong bản kiểm kê/kế hoạch và biên nhận của mình cho thao tác dừng chỉ ứng dụng. Một bên nhận kế thừa
bỏ qua trường này sẽ bị từ chối trong giai đoạn chuẩn bị, trước khi bất kỳ node nào bị dừng;
controller không bao giờ âm thầm thay thế bằng thao tác dừng toàn bộ. Đây là điều kiện tiên quyết để kích hoạt,
không phải là chế độ tương thích tự động.

Không gian tên `project/deployed/app` kế thừa vẫn hỗ trợ một stack nguồn cho mỗi
dự án trên một node. Nhiều stack nguồn chạy đồng thời trên cùng một node cần mô hình
phân bổ chuẩn tắc trong [G09](./release-readiness.md); trong thời gian chờ đợi, các xung đột sẽ bị từ chối.
Các đích triển khai được ghi nhận bền vững trước khi công việc từ xa bắt đầu. Lệnh dừng sẽ hợp nhất
nhật ký đó với khai báo hiện tại và giữ lại các đích đã bị xóa qua các lần
khởi động lại controller; các nghĩa vụ chỉ được xóa bỏ sau khi có đầy đủ mọi biên nhận và bản sửa đổi
nhật ký khớp nhau. Ngay cả việc chuyển đổi từ khai báo từ xa sang cục bộ cũng không xóa bỏ
các nghĩa vụ từ xa. Các đợt triển khai được thực hiện trước khi nhật ký này tồn tại đòi hỏi một bản
kiểm kê ban đầu đã được kiểm toán; các nguồn lịch sử không khả dụng vẫn được đánh dấu rõ ràng là khoảng trống.
Bản kiểm kê Docker phải đọc được trên mọi node tham gia; một Docker daemon không khả dụng
sẽ không bị diễn giải là một bản kiểm kê trống. Những ranh giới này giữ cổng vòng đời đầy đủ
ở trạng thái mở cho đến khi quá trình di chuyển phân bổ và nghiệm thu cụm máy vượt qua.
