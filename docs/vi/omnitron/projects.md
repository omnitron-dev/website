---
id: "vi/omnitron/projects"
slug: "/vi/docs/omnitron/projects"
title: "Dự án và stack"
description: "Tạo hoặc đăng ký các dự án Xec và Kysera, vận hành các lệnh chạy một lần và giám sát ứng dụng trong các môi trường được đặt tên."
locale: "vi"
canonicalId: "omnitron/projects"
canonicalSha256: "e3f00ddaa7514bb3"
---

# Dự án và stack {#projects-and-stacks}

Đăng ký một kho lưu trữ (repository) một lần duy nhất. Một dự án (project) sở hữu các ứng dụng và thư viện nội bộ của nó;
một stack chọn các ứng dụng, hạ tầng và vị trí triển khai (placement) cho một môi trường được đặt tên.
`local`, `test`, `stage` và `prod` là những tên stack thông thường, không phải các dự án riêng biệt.
Một stack có thể chạy trên một máy hoặc trải rộng trên nhiều nút (node), kết hợp giữa các tiến trình, container
và các dịch vụ bên ngoài được cấu hình tường minh.

| Ranh giới | Sở hữu | Không ngụ ý |
| --- | --- | --- |
| Project | Kho lưu trữ, định nghĩa ứng dụng, thư viện nội bộ, cấu hình stack | Một máy chủ hoặc một môi trường duy nhất |
| Stack | Lựa chọn ứng dụng, ghi đè dịch vụ, các nút, chính sách triển khai | Một dự án mới hoặc một bản sao mã nguồn |
| Placement | Một ứng dụng/dịch vụ cụ thể trên một nút vật lý | Quyền sở hữu toàn bộ stack |
| Service connection | Đích đến và thông tin xác thực tường minh của bên tiêu thụ | Quyền triển khai hoặc dừng bên cung cấp |

Giữ mã nội bộ dùng chung trong các gói workspace. Tải các thư viện được đánh phiên bản độc lập
từ [kho đăng ký gói Omnitron](../getting-started/package-registry.md) và khóa phiên bản của chúng. Một bản checkout phát triển là một ghi đè cục bộ
tường minh, không phải phụ thuộc production trỏ vào hệ thống tệp của một kho lưu trữ khác.

## Chọn dự án theo khối lượng công việc {#choose-a-project}

Omnitron 0.4.15 cung cấp các lựa chọn độc lập cho tự động hóa, lưu trữ và giám sát trong **Projects → Create project**. Hãy chọn một tác vụ bên dưới để xem lệnh CLI tương ứng. Chạy từng ví dụ trong một thư mục trống riêng của nó.

:::tabs{label="Chọn một dự án độc lập"}
:::tab{label="Xec" value="xec"}
Sử dụng Xec cho một tác vụ kiểm tra kho lưu trữ theo yêu cầu. Mẫu khởi tạo (starter) chỉ có một phụ thuộc runtime là `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Lệnh này kiểm tra các chương trình được tạo bằng Node, in ra tên tệp và thoát. Hãy mở rộng `starter-task.js` với công việc mà tác vụ kiểm tra của bạn cần thực hiện.
:::
:::tab{label="Kysera" value="kysera"}
Sử dụng Kysera khi một script cần lưu trữ và truy xuất dữ liệu. SQLite cho phép bạn thử nghiệm toàn bộ luồng ngay trên máy của mình.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Lệnh này tạo `starter_events` trong `starter.sqlite`, chèn một sự kiện thông qua trình thực thi Kysera và đọc lại theo ID của nó. Đối với cơ sở dữ liệu PostgreSQL hoặc MySQL hiện có, hãy chọn `--database postgresql` hoặc `--database mysql` khi khởi tạo và cung cấp `PROJECT_OBSERVATIONS_DATABASE_URL` khi chạy lệnh. Sử dụng một cơ sở dữ liệu nơi ví dụ được phép tạo bảng và ghi một dòng dữ liệu.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Kết hợp cả hai cho một tác vụ cần để lại kết quả bền vững, chẳng hạn như ghi lại kết quả của một lần kiểm tra cục bộ.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec kiểm tra các chương trình và gọi lệnh xử lý dữ liệu. Đầu ra bao gồm ID sự kiện đã lưu. Mỗi lần gọi mới sẽ ghi thêm một dòng. Manifest bao gồm Xec, trình thực thi Kysera, Kysely và driver SQLite. Hãy thêm các truy vấn báo cáo và lịch chạy của bạn khi khối lượng công việc yêu cầu.
:::
:::

Mỗi ví dụ chạy đến khi hoàn tất và khai báo không có stack nào (`0` stack). Nếu một tiến trình cần duy trì trạng thái trực tuyến, hãy chọn `--service node` cho một worker thông thường hoặc `--service titan` cho vòng đời ứng dụng của Titan. Khi đó Omnitron sẽ khai báo một stack `dev` và theo dõi trạng thái sẵn sàng của worker. Bạn có thể kết hợp bất kỳ tùy chọn dịch vụ nào với các lựa chọn tự động hóa và lưu trữ tương tự.

Để vận hành tác vụ thông qua controller, hãy tạo định nghĩa của nó trong thư mục dự án bằng `npm run --silent pipeline`. Tệp README được tạo sẽ hướng dẫn bạn từng bước kiểm tra, lưu, rà soát và khởi chạy chính xác định nghĩa đó. Lần chạy và đầu ra của nó sẽ xuất hiện dưới mục **Pipelines** trong không gian làm việc hệ thống. Bước rà soát sẽ ghim đồ thị thực thi và thư mục làm việc. Quá trình thực thi sử dụng mã nguồn và các phụ thuộc hiện có tại đó khi lần chạy bắt đầu.

[Phiên phỏng vấn Studio](./studio.md#try-agent-studio) cung cấp một cách tiếp cận có hướng dẫn để lựa chọn các năng lực tương tự và kiểm tra tác động của chúng trước khi tạo tệp.

## Đưa vào một dự án Xec hoặc Kysera hiện có {#bring-an-existing-project}

Từ kho lưu trữ hoặc thành viên workspace bạn muốn quản lý, hãy kiểm tra các khai báo gói được phát hiện, tạo cấu hình, sau đó đăng ký thư mục.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Bước xem trước đọc các manifest gói và những thành viên workspace npm, Yarn hoặc pnpm đã khai báo. Bước ghi chỉ thêm `omnitron.config.ts` với `apps` và `stacks` trống. Các script, phụ thuộc, tệp khóa và cơ sở dữ liệu hiện có của bạn vẫn giữ nguyên vòng đời hiện tại. Nếu kho lưu trữ đã có sẵn cấu hình, hãy rà soát nó và đi thẳng tới bước đăng ký.

## Bắt đầu với một cấu hình {#start-with-one-configuration}

Định nghĩa các ứng dụng một lần trong tệp `omnitron.config.ts` ở thư mục gốc, và mô tả các môi trường
trong map `stacks` của nó. Đăng ký thư mục gốc, sau đó sử dụng cùng một danh tính dự án ở mọi nơi:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Xem [cấu hình](./configuration.md), [ghi đè hạ tầng](./infrastructure.md#stack-level-overrides)
và [phê duyệt bản phát hành](./releases.md). Việc thăng cấp (promote) một bản phát hành không tạo ra một dự án khác.

## Kết hợp cấu hình trong kho lưu trữ lớn {#compose-configurations-in-a-large-repository}

Một thư mục cấu hình được duy trì độc lập bên trong cùng kho lưu trữ có thể
đóng góp các stack cho dự án sở hữu nó. Nó vẫn chỉ là một nguồn cấu hình, không phải một
không gian làm việc khác trong menu dự án. Mọi stack nguồn đều được gán một tên tường minh và duy nhất trong
dự án sở hữu:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console cung cấp thao tác tương tự thông qua **Projects → Import stacks**. Thư mục
phải phân giải nằm bên trong kho lưu trữ đã đăng ký; symlink không thể thoát ra ngoài ranh giới đó.
Hãy ánh xạ toàn bộ các stack nguồn đã cấu hình và do người dùng tạo. Xung đột tên sẽ bị từ chối.
Cấu hình là mã dự án có thể thực thi: việc nhập cấu hình là thao tác dành cho quản trị viên.

Một lệnh `project add` mới cho thư mục đã thuộc quyền sở hữu của một dự án đã đăng ký sẽ bị từ chối
kèm theo hướng dẫn nhập các stack của nó. Phần cài đặt dự án hiển thị các nguồn cấu hình;
luồng điều hướng vẫn giữ nguyên là **project → stack**.

## Hợp nhất đăng ký cũ hơn mà không làm gián đoạn ứng dụng {#consolidate-an-older-registration-without-interrupting-applications}

Nếu một thư mục con của kho lưu trữ trước đây được đăng ký là `sample-research`, hãy gắn
danh tính runtime hiện có của nó một cách tường minh:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Thao tác này xóa bỏ dự án danh mục (catalogue) riêng biệt một cách nguyên tử (atomic) và gán cấu hình của nó
cho `sample`. Nó không dừng, khởi động lại hay đổi tên các tiến trình. Các thiết lập tự khởi động, secret,
checkpoint, danh tính log/metric và các đăng ký thử nghiệm hiện có vẫn giữ nguyên
namespace ban đầu của chúng. Các thao tác stack trên CLI phân giải tên công khai về các namespace đó.
`omnitron logs sample/research/api` phân giải cùng một ứng dụng như tên cũ của nó.
Các công cụ chẩn đoán tiến trình cấp thấp vẫn có thể hiển thị tên runtime được giữ lại.

Log và metric trên phạm vi toàn dự án bao gồm cả các nguồn cấu hình thuộc sở hữu; việc chọn một
stack sẽ thu hẹp phạm vi về nguồn đó. Console khôi phục lựa chọn đã lưu của bản đăng ký trước đây
bên trong dự án sở hữu. Bản đồ hạ tầng sử dụng cùng quyền sở hữu này.

RPC yêu cầu `expectedRevision`; CLI và Console cung cấp revision danh mục mà chúng
đọc được. Một thay đổi đồng thời sẽ làm thao tác bị từ chối thay vì ghi đè lên. Quyền sở hữu cấu hình
và việc xóa hàng dự án cũ được commit cùng nhau trong SQLite với độ bền đồng bộ FULL.
Quá trình khôi phục và liệt kê bản sao lưu cơ sở dữ liệu đều bao gồm mọi nguồn.

Để hoàn tác riêng việc thay đổi quyền sở hữu mà không đảo ngược lịch sử mới hơn:

```bash
omnitron project configuration detach sample research
```

Thao tác này khôi phục bản đăng ký độc lập trước đó và bảo toàn trạng thái runtime của nó.
Không khôi phục toàn bộ cơ sở dữ liệu daemon cũ đè lên dữ liệu đo lường (telemetry) mới hơn để hoàn tác một lần nhập.
Một chủ sở hữu đang có các cấu hình được nhập vào không thể bị xóa cho đến khi chúng được tách ra.

## Tái sử dụng dịch vụ xuyên ranh giới dự án {#reuse-a-service-across-project-boundaries}

Một dự án tiêu thụ không nhập cấu hình của bên cung cấp hay chia sẻ vòng đời của nó.
Hãy khai báo một đích đến bên ngoài bằng `serviceOverrides.external` của stack; ràng buộc
thông tin xác thực của bên tiêu thụ thông qua các tiện ích secret của dự án. Bên cung cấp vẫn
chịu trách nhiệm về việc triển khai, dữ liệu và tính sẵn sàng của mình. Việc dừng bên tiêu thụ không được phép
làm dừng bên cung cấp đó hoặc xóa dữ liệu của nó. Sử dụng thông tin xác thực riêng biệt với quyền tối thiểu cho
từng stack tiêu thụ, cùng với phiên bản API/giao thức và chính sách tương thích tường minh.

Hiện nay các kết nối này là những endpoint tường minh. Một ghi đè bên ngoài sẽ vô hiệu hóa việc
cấp phát cục bộ dịch vụ đó; topology báo cáo bằng chứng cấu hình, không phải bằng chứng
về lưu lượng trực tiếp hay trạng thái sức khỏe. Khả năng khám phá hợp đồng liên dự án, tự động
chọn bên cung cấp và triển khai có nhận thức bên tiêu thụ là các tính năng mặt phẳng điều khiển trong tương lai, không phải
quyền hạn được ngụ ý từ một endpoint hay tên hiển thị dùng chung.

Xem [không gian làm việc topology](./topology.md) và
[hợp đồng mặt phẳng điều khiển bền bỉ](./resilient-control-plane.md) để nắm sự khác biệt
giữa vị trí triển khai mong muốn, trạng thái quan sát được và quá trình thực thi đã được phê duyệt.


## Xác minh việc khởi chạy stack độc lập {#verify-a-standalone-stack-start}

Để giữ một stack cục bộ chạy trên mã đã được rà soát trong khi bản checkout của lập trình viên thay đổi,
hãy [chuẩn bị và chọn một bản phát hành cục bộ](./releases.md#pin-a-local-stack). Ghi nhận lựa chọn
cho từng stack. Các thư mục làm việc và dữ liệu bền vững của nó vẫn
gắn với dự án đã đăng ký.
Đường dẫn checkout không phải là bằng chứng của chế độ phát triển: hãy kiểm tra danh tính bản phát hành
của ứng dụng đang chạy. Xem [chế độ phát triển và bản phát hành được chọn](./releases.md#development-mode-and-a-selected-release)
để biết ranh giới lựa chọn toàn stack hiện tại và hành vi HMR.

Trước khi khởi chạy một stack cục bộ, hãy mở **Stacks → Diagnose** hoặc chạy
`omnitron stack diagnose sample local`. Lần kiểm tra chỉ đọc này cho biết ai đang quản lý
từng dịch vụ và các điều kiện tiên quyết nào có thể được xác minh khi các ứng dụng đang dừng.

Khi bạn dự định khởi chạy stack, hãy chạy `omnitron --json stack start sample local`.
Kiểm tra mã thoát, `data.outcome`, cùng các bộ đếm `data.online` và `data.total`.
Một lần khởi chạy thành công một phần sẽ trả về mã thoát 1. Nếu kết nối bị ngắt, hãy đọc trạng thái
hiện tại trước khi gửi một yêu cầu khởi chạy khác.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Mở mục **Applications** của stack trong Console hoặc đọc các hàng **Apps**
trong trạng thái CLI. **Process** và **Health** là hai cột riêng biệt: các tiến trình đang trực tuyến
vẫn có thể thất bại ở các kiểm tra nghiệp vụ miền (domain check). Bản tóm tắt sức khỏe của stack chỉ ra các cảnh báo,
lỗi và quan sát bị thiếu; phần chi tiết giữ lại thông tin ứng dụng và nút.
**Start prerequisites** kiểm tra cấu hình và việc cấp phát mà không khởi chạy
bất cứ thứ gì. Xem [chỉ số tiến trình và trạng thái sức khỏe](./diagnostics.md#process-health-and-start-prerequisites).

Các bản triển khai độc lập sử dụng quy trình khởi chạy thông thường. Trên một cụm HA đã đăng ký,
một người vận hành đang khôi phục một bản cài đặt đã dừng trước đó có thể
[khôi phục hoạt động bản phát hành đã xác minh của cụm](#resume-installed-applications).

## Dừng stack có xác nhận {#confirmed-stack-stops}

Trong Console, chọn **Review stop…** trên thẻ stack hoặc trang chi tiết của stack đó. Bản kiểm kê chỉ đọc tương tự cũng khả dụng cho người xem thông qua lệnh `omnitron --json stack stop <project> <stack> --dry-run`. Mỗi hàng xác định node, đăng ký runtime, các ứng dụng và các container. Một owner không khả dụng hoặc một ràng buộc nguồn bị thiếu sẽ hiển thị kèm theo lý do và ngăn việc xác nhận. Việc mở hoặc đóng màn hình xem lại không làm thay đổi chế độ tự động khởi chạy lại (automatic resume) hay tạo ra một thao tác dừng.

Chọn giữa việc dừng **applications and infrastructure** (mặc định) hoặc **applications only** (chỉ dừng ứng dụng) và giữ lại các container của stack. Đối với tùy chọn thứ hai, hãy sử dụng `--keep-infrastructure` trong cả bước xem lại lẫn bước thực thi:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Người vận hành có thể xác nhận danh mục đã xem lại trong Console. Đối với tự động hóa, hãy truyền giá trị `data.digest` được trả về vào cùng lệnh đó với `--review <digest>`. Giá trị digest này ràng buộc cả chế độ đã chọn lẫn danh mục ứng dụng/tài nguyên. Nếu thay đổi chế độ, thế hệ tiến trình (process generation), phân bổ hoặc danh sách tài nguyên, bạn cần thực hiện một lượt xem lại mới. Mã thoát khác 0 và digest bằng null có nghĩa là không thể xác minh toàn bộ tác động.

`omnitron stack stop <project> <stack>` chuẩn bị một kế hoạch có kiểm tra quyền sở hữu trên **mọi node tham gia trước khi gửi bất kỳ lệnh dừng nào**. Mỗi node ghi lại định danh thao tác vào nhật ký SQLite riêng tư của mình, cùng với các thế hệ ứng dụng hiện tại và các ID container Docker bất biến. Kế hoạch sẽ hết hạn sau mười phút nếu chưa được thực thi. Quá trình chuẩn bị không dừng ứng dụng hay xóa container.

Sau khi được chấp nhận, controller sẽ vô hiệu hóa bền vững cơ chế tự động khởi chạy lại stack. Process owner lưu bền vững một rào chắn thực thi (execution fence) riêng biệt trước khi kết thúc bất kỳ tiến trình nào. Rào chắn đó cũng từ chối các lượt khởi động lại từ watcher, thao tác scaling và các lượt khởi động phục hồi tự động. Chỉ một lệnh khởi động stack mới tường minh mới có thể gỡ bỏ rào chắn này sau khi thao tác dừng trước đó đã được xác nhận.

Ở chế độ mặc định, các ứng dụng sẽ kết thúc trước hạ tầng của chúng. Quá trình đối soát hạ tầng và việc cấp phát đã được chấp nhận trước đó sẽ được xử lý cạn (drain) trước khi gỡ bỏ container một cách an toàn. Các Docker volume được giữ lại. Nếu một tiến trình thoát lỗi, việc gỡ bỏ hạ tầng trên node đó sẽ bị ngăn chặn.

Với `--keep-infrastructure`, việc kết thúc ứng dụng và rào chắn thực thi của nó vẫn diễn ra tương tự, nhưng các container hiện có, quyền sở hữu hạ tầng và danh mục đích từ xa (remote target inventory) được giữ nguyên. Bản phát hành đã chọn không thay đổi. Cơ chế tự động khởi chạy lại ứng dụng bị vô hiệu hóa ở cả hai chế độ: việc giữ lại container không kích hoạt lại ứng dụng sau khi backend hoặc owner khởi động lại. Hãy sử dụng lệnh khởi động stack tường minh khi quá trình bảo trì hoàn tất. Do đó, một stack có ứng dụng đã dừng vẫn có thể có hạ tầng đang chạy; hãy kiểm tra riêng biệt `stack runtime` và chẩn đoán hạ tầng. Các stack khác và kết nối RPC của node vẫn khả dụng.

Node chỉ trả về biên nhận bền vững (durable receipt) sau khi quá trình kết thúc tiến trình, thu hồi dịch vụ RPC và kết quả hạ tầng được yêu cầu đã được xác nhận: không còn container đối với thao tác dừng toàn bộ, hoặc giữ nguyên đúng các ID container đối với thao tác chỉ dừng ứng dụng. Danh mục container được giữ lại bị thay đổi sẽ khiến thao tác ở trạng thái chưa được xác nhận. Việc thử lại một định danh thao tác sẽ đối soát biên nhận của nó; một biên nhận cũ không thể xác nhận cho một thế hệ ứng dụng mới hơn. Tình trạng hết thời gian chờ (timeout) hoặc mất kết nối vẫn được xem là **chưa xác nhận (unconfirmed)**. Điều này không có nghĩa là các ứng dụng đã dừng, và cũng không kích hoạt cơ chế dự phòng để buộc dừng theo tên ứng dụng thuần túy, cổng hoặc thư mục.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Phản hồi bao gồm `stopOperation`: định danh, giai đoạn, ý định đã cam kết, kết quả trên từng node và các lý do chẩn đoán. Console sử dụng cùng một trạng thái đã lưu bền vững đó, kể cả sau khi tải lại trang hoặc khởi động lại backend. Một thao tác dừng thất bại sẽ giữ lại các tài nguyên cần thiết cho việc đối soát; hãy hoàn tất thao tác đó trước khi bắt đầu một đợt triển khai mới. Mọi thao tác dừng do người dùng thực hiện đều ghi lại kết quả thành công hoặc thất bại vào nhật ký kiểm toán (audit trail).

### Khởi chạy lại các ứng dụng đã cài đặt {#resume-installed-applications}

Sau khi người vận hành xác nhận một thao tác dừng đã ký, controller được bầu chọn có thể khởi chạy lại chính các ứng dụng đã cài đặt đó trên các node ban đầu của chúng. Chọn **Resume installed apps** trong Console hoặc chạy:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Mỗi node phải vẫn còn được ràng buộc với stack nguồn, đồng thời giữ lại các thế hệ tiến trình đã dừng và các artifact phát hành đã được xác minh. Thao tác dừng phải xác định chính xác thao tác của từng node và không được xóa bất kỳ container nào. Vị trí triển khai (placement) bị thay đổi, thiếu năng lực của owner, biên nhận cũ không có ID thao tác của node, hoặc thiếu bản cài đặt sẽ ngăn chặn quá trình phục hồi. Hãy xem lại một thao tác dừng mới để thay thế biên nhận cũ. Sử dụng quy trình triển khai (deployment) khi một ứng dụng cần bản phát hành hoặc cấu hình khác.

Process owner gắn kết thế hệ ứng dụng, cấu hình khởi chạy, manifest, gói lưu trữ (archive) và cây thư mục đã cài đặt tại thời điểm khởi chạy đã xác minh. Riêng việc nâng cấp backend không thể tái tạo lại bằng chứng này cho một owner cũ. Các ứng dụng Node cổ điển (Classic Node) phải xác nhận trạng thái sẵn sàng qua IPC trong vòng 30 giây (ví dụ: `process.send?.("ready")`).

Bước chuẩn bị sẽ kiểm tra mọi node trước lượt khởi chạy đầu tiên. Mỗi owner khởi chạy lại các ứng dụng của mình theo thứ tự phụ thuộc. Một node chỉ xác nhận thành công sau khi quan sát thấy tất cả các ứng dụng đều trực tuyến. Kết quả trả về xác định thao tác, từng node riêng lẻ, các ứng dụng đã quan sát, thời gian và lý do thất bại. Nếu mất tín hiệu xác nhận, hệ thống sẽ kích hoạt việc đọc biên nhận bền vững của node. Controller sẽ ngừng điều phối ngay tại mục tiêu đầu tiên không chắc chắn. CLI trả về mã thoát khác 0 đối với kết quả chỉ hoàn thành một phần hoặc chưa được xác nhận.

Sử dụng trạng thái stack để kiểm tra `resumeOperation` đã lưu bền vững sau khi mất kết nối. Một kết quả quan sát mô tả trạng thái các ứng dụng tại đúng thời điểm đó. Để biết tình trạng hoạt động hiện tại, hãy kiểm tra các vị trí triển khai trực tiếp (live placements) và chẩn đoán ứng dụng của stack. Sau một lần khởi động một phần, hãy kiểm tra các node bị ảnh hưởng, sau đó xem lại và hoàn tất một thao tác dừng mới trước khi thực hiện lại nỗ lực phục hồi. Quá trình phục hồi vẫn giữ nguyên chính sách tự động khởi động đã bị vô hiệu hóa trước đó.

### Các phân bổ hiện có và quá trình triển khai {#existing-allocations-and-rollout}

Các cấu hình node được sinh ra mang theo `managedOrigin: { project, stack }` và `infrastructureOwnership: 'controller'`. Stack nguồn sở hữu việc cấp phát và các lượt di chuyển (migration); phân bổ cục bộ được sinh ra sẽ sử dụng các kết nối đã phân giải tường minh và khởi động ứng dụng mà không tạo thêm một stack hạ tầng nào khác. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership). Cả thao tác dừng từ controller từ xa lẫn thao tác dừng trực tiếp đối với stack cục bộ được sinh ra đó đều sử dụng cùng một giao thức ràng buộc nguồn, bao gồm cả hạ tầng của nó. Quá trình xuất bản (publication) giữ nguyên ràng buộc này và từ chối ghi đè lên một phân bổ thuộc quyền sở hữu của stack khác. Một phân bổ hiện có chưa được ràng buộc đòi hỏi một quá trình di chuyển tường minh, có kiểm tra bằng chứng; controller mới không bao giờ đoán quyền sở hữu dựa trên tên của project. Các owner và node cũ chưa có giao thức này phải được nâng cấp trước khi tính năng dừng từ xa có xác nhận trở nên khả dụng. Bên nhận phải xác nhận tường minh `keepInfrastructure: true` trong danh mục/kế hoạch và biên nhận của mình đối với thao tác chỉ dừng ứng dụng. Một bên nhận cũ bỏ qua trường này sẽ bị từ chối ngay trong giai đoạn chuẩn bị, trước khi bất kỳ node nào bị dừng; controller không bao giờ âm thầm thay thế bằng một thao tác dừng toàn bộ. Đây là điều kiện tiên quyết để kích hoạt, không phải chế độ tương thích tự động.

Không gian tên (namespace) cũ `project/deployed/app` vẫn hỗ trợ một stack nguồn cho mỗi project trên một node. Các stack nguồn chạy đồng thời trên cùng một node cần mô hình phân bổ chuẩn trong [G09](./release-readiness.md); trong thời gian đó, mọi xung đột sẽ bị từ chối. Các đích triển khai được ghi lại bền vững trước khi công việc từ xa bắt đầu. Thao tác dừng sẽ hợp nhất nhật ký đó với khai báo hiện tại và giữ lại các đích đã bị xóa qua các lần khởi động lại controller; các nghĩa vụ chỉ được xóa bỏ sau khi nhận đủ mọi biên nhận và có bản sửa đổi nhật ký (journal revision) khớp nhau. Ngay cả việc thay đổi từ khai báo từ xa sang khai báo cục bộ cũng không xóa bỏ các nghĩa vụ từ xa. Các bản triển khai được thực hiện trước khi nhật ký này tồn tại đòi hỏi một bản kiểm kê ban đầu đã được kiểm toán; các nguồn lịch sử không khả dụng vẫn được ghi nhận là khoảng trống tường minh. Danh mục Docker phải đọc được trên mọi node tham gia; một Docker daemon không khả dụng sẽ không bị diễn giải là danh mục trống. Những ranh giới này giữ cho cổng vòng đời đầy đủ (full lifecycle gate) ở trạng thái mở cho đến khi quá trình di chuyển phân bổ và nghiệm thu toàn bộ fleet vượt qua.
