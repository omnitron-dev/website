---
id: "vi/omnitron/topology"
slug: "/vi/docs/omnitron/topology"
title: "Không gian làm việc Topology"
description: "Kiểm tra vị trí triển khai vật lý và các kết nối đã cấu hình, xem xét các thay đổi mục tiêu, đồng thời tách biệt ý định mục tiêu khỏi quá trình thực thi runtime."
locale: "vi"
canonicalId: "omnitron/topology"
canonicalSha256: "6fdd89895a8a28f2"
---

# Không gian làm việc Topology {#topology-workspace}

Sử dụng **Topology** để trả lời ba câu hỏi: những gì đã được khai báo, chúng đang chạy ở đâu
và bằng chứng nào hỗ trợ từng kết nối. Sử dụng **Workspace** để thiết kế và xem xét
vị trí triển khai mục tiêu cho một project và stack.

:::note{title="Ranh giới thực thi"}
Không gian làm việc lưu ý định mục tiêu. **Accept target** và `omnitron topology apply`
không làm thay đổi cấu hình project có thể thực thi, không khởi động hay dừng ứng dụng,
không di chuyển dữ liệu và không ảnh hưởng đến auto-resume. Việc triển khai stack thông thường
vẫn tiếp tục sử dụng các stack đã cấu hình của project. Một mục tiêu không phải là một
quá trình di trú runtime đã được phê duyệt.

Cơ chế tự động thay thế node, lập lịch fleet theo tài nguyên và failover cơ sở dữ liệu
được đặc tả trong [thiết kế control-plane có khả năng phục hồi](./resilient-control-plane.md).
Chúng không được kích hoạt chỉ bằng việc lưu một mục tiêu.
:::

## Đọc bản đồ hạ tầng {#read-the-infrastructure-map}

Bản đồ tổng thể kết hợp danh mục tiến trình/container thực tế của daemon này với
các quan sát stack từ xa trên các project đã đăng ký. Việc chọn một project hoặc stack
sẽ thu hẹp chế độ xem đó. Các thẻ replica mang định danh node vật lý: hai node chạy
cùng một ứng dụng vẫn là các vị trí triển khai tách biệt.

| Bằng chứng | Ý nghĩa |
| --- | --- |
| Quan sát tiến trình | Daemon sở hữu đã phản hồi với tiến trình này và trạng thái của nó |
| Quan sát container | Runtime sở hữu đã trả về trạng thái và tình trạng health của container này |
| Endpoint đã cấu hình | Cấu hình khởi chạy ứng dụng chỉ định đích đến này |
| Phụ thuộc đã khai báo | Ứng dụng khai báo một phụ thuộc khởi động |
| Quan sát không xác định | Không thể đọc nguồn này; chưa thể chứng minh là vắng mặt hay gặp lỗi |

Các kết nối suy ra từ cấu hình không khẳng định có lưu lượng truy cập thực tế đang diễn ra.
Một loopback endpoint chỉ kết nối tới dịch vụ trên cùng một node vật lý. Một endpoint
mơ hồ sẽ không bị gắn tùy tiện vào cơ sở dữ liệu khớp đầu tiên. Một container đã
dừng không được xem là khỏe mạnh chỉ vì lần kiểm tra health gần nhất của nó thành công.

Các quan sát từ xa lưu giữ lỗi theo từng node và thời điểm quan sát. Một replica không thể
truy cập sẽ không xóa mất replica khỏe mạnh, không biến thành danh mục rỗng và không bị
tính là một ứng dụng đã dừng chắc chắn. Các bản tóm tắt ứng dụng logic có thể ở trạng thái
suy giảm trong khi trình kiểm tra node giải thích vị trí triển khai nào đã không thể đọc được.

Việc kéo thả đồ thị chỉ thay đổi bố cục hiển thị. Tìm kiếm, chế độ xem đồ thị/danh sách,
trình kiểm tra kết nối và [điều hướng bằng bàn phím](./console.md#topology) vẫn khả dụng
mà không làm thay đổi ý định triển khai.

## Cô lập dịch vụ ứng dụng {#application-service-isolation}

Topology tiến trình là đồ thị RPC cục bộ bên trong một lần khởi chạy ứng dụng. Mỗi
ứng dụng khai báo `topology.expose` hoặc `topology.access` sẽ nhận được ngữ cảnh
Netron gốc riêng và một Unix listener riêng tư, thuộc quyền sở hữu của owner tiến trình
thường trú. Namespace quản lý của backend được tách biệt riêng.

Hai project, stack hoặc instance có thể công bố cùng tên và phiên bản dịch vụ mà
không dùng chung một provider. Ví dụ, `sample/dev/quotes` và `sample/test/quotes`
đều có thể công bố `CollectorWorker`; mỗi consumer phân giải worker của chính ứng
dụng mình thông qua `createToken('topology:CollectorWorker')`. Không cần đổi tên dịch
vụ hay cấu hình thêm namespace.

Trong phạm vi một ứng dụng, mỗi cặp tên/phiên bản dịch vụ có một provider được khai báo.
Provider thứ hai sẽ gây lỗi khởi động; Omnitron không bao giờ âm thầm thay thế một
provider khác. Các pool proxy vẫn giữ cơ chế cân bằng tải PM, và các singleton proxy
phân giải child hiện tại sau khi khởi động lại mà không thay thế định nghĩa dịch vụ
của consumer.

Các bước kiểm tra khám phá có giới hạn giống nhau được áp dụng cho cả pool và tiến
trình đơn. Một ứng dụng vẫn ở trạng thái `starting` cho đến khi các child đã khai báo
của nó khởi động xong và việc công bố provider hoàn tất; chỉ một child sẵn sàng không thể
báo hiệu một ứng dụng chưa hoàn tất là đã trực tuyến. Các dịch vụ không thể gọi bị thiếu,
metadata không hợp lệ và lỗi RPC đều giữ lại tên ứng dụng và tên provider trong lỗi khởi
động. Kiểm tra qua CLI và chi tiết ứng dụng trên Console đều đọc cùng bản ghi lỗi đó.
Quá trình khởi động thất bại sẽ giải phóng tài nguyên của lần khởi chạy đó; việc dọn dẹp
chưa hoàn tất vẫn được giữ quyền sở hữu và có thể thử lại thay vì bị báo cáo là đã dừng
thành công.

Việc dừng hoặc build lại một ứng dụng chỉ đóng listener và các provider của riêng nó.
Quá trình chuyển giao backend bảo toàn các ngữ cảnh do owner nắm giữ này. Các SDK ứng
dụng đóng gói hiện có vẫn tiếp tục sử dụng hợp đồng bootstrap và API `topology.access`
của chúng. Một owner cũ hơn phải được nâng cấp để có được sự cô lập này; năng lực này
được báo cáo là `applicationTopology@1`, và việc nâng cấp owner đòi hỏi một lần khởi
động lại ứng dụng có kế hoạch.

Các kết nối có chủ đích tới các dịch vụ công khai của ứng dụng khác sử dụng một Netron
endpoint tường minh. Một tra cứu ngang hàng thuần túy không bao giờ dự phòng sang ứng
dụng khác hoặc sang socket quản lý. Các thư mục Unix dùng quyền `0700` và socket dùng
quyền `0600`; điều này tách biệt các namespace định tuyến, trong khi tài khoản hệ điều
hành và container cung cấp khả năng cô lập giữa các workload không tin cậy lẫn nhau.

## Phạm vi bao phủ khai báo {#declaration-coverage}

Mở **Declarations** cho project đã chọn để làm mới metadata bootstrap mà bản đồ sử dụng.
Thao tác quản trị này đọc từng bootstrap duy nhất trong một tiến trình riêng biệt và
ghi nhận các khai báo `requires` và `omnitronConfig` của nó vào kho lưu trữ SQLite của
daemon. Thao tác này không gọi các lifecycle hook của ứng dụng hay khởi động một stack.
Việc import có thể thực thi mã nguồn project đáng tin cậy: làm mới là một thao tác quản
trị tường minh, trong khi các lượt đọc của người xem thông thường không bao giờ import
mã bootstrap.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

Cửa sổ đọc bị giới hạn ở 30 giây cho mỗi bootstrap và 90 giây trên toàn project. Một
khai báo bị lỗi hoặc chưa đọc được sẽ giữ lại snapshot trước đó cùng cảnh báo phạm vi
bao phủ hiển thị rõ; CLI sẽ thoát với mã khác không đối với kết quả một phần. Hãy làm
mới sau khi build lại ứng dụng hoặc thay đổi các phụ thuộc của chúng. Hết thời gian chờ
HTTP không phải là hủy bỏ: hãy tải lại bản đồ để kiểm tra phạm vi bao phủ đã được ghi nhận
trước khi thử lại.

Mở rộng mục **declarations available** bên dưới thanh công cụ để kiểm tra nguồn và
thời điểm ghi nhận của từng ứng dụng. Đồ thị JSON và `topology show` cung cấp cùng
thông tin phạm vi bao phủ này:

| Nguồn | Ý nghĩa |
| --- | --- |
| `entry` | Không có bootstrap; các phụ thuộc lấy từ entry ứng dụng đã cấu hình |
| `launch` | Khai báo được execution owner ghi nhận khi tải ứng dụng này |
| `snapshot` | Khai báo được lưu bền vững từ một lần làm mới tường minh hoặc chuẩn bị stack |
| `memory` | Metadata tương thích chỉ có sẵn trong bộ nhớ đệm/checkpoint của tiến trình trước đó |
| `missing` | Khai báo bootstrap không khả dụng; chỉ cấu hình tường minh là không đủ cho phạm vi bao phủ đầy đủ |

Một owner mới mang theo các khai báo khi khởi chạy xuyên suốt các lần chuyển giao backend.
Các snapshot đã lưu bền vững cũng tồn tại sau khi backend khởi động lại nguội. Đồ thị
báo cáo tệp bootstrap đã ghi nhận bị thay đổi hoặc bị thiếu mà không cần thực thi nó.
Mã băm của nó bao phủ tệp bootstrap nguồn/đã biên dịch được chọn, **không bao gồm toàn bộ
cây phụ thuộc được import**. Snapshot không phải là trình theo dõi mã liên tục hay bằng
chứng về các kết nối đang hoạt động. Lỗi, nguồn và thời điểm ghi nhận vẫn được hiển thị
thay vì biến một phụ thuộc không xác định thành một phụ thuộc vắng mặt. Các bản ghi khai
báo riêng tư được giữ lại trong kho lưu trữ của daemon; phản hồi cho người xem chỉ chứa
danh tính endpoint đã được lọc sạch, bằng chứng phụ thuộc và phạm vi bao phủ, tuyệt đối
không chứa giá trị biến môi trường hay thông tin xác thực.

## Thiết kế mục tiêu {#design-a-target}

1. Chọn một project và stack, sau đó mở **Workspace**.
2. Trong **Placement**, chọn các ứng dụng đã bật của project và gán chúng cho các node
   fleet đã đăng ký. Một mục tiêu cục bộ không có node từ xa; một mục tiêu từ xa có một
   node; một mục tiêu cluster có một hoặc nhiều node.
3. Kiểm tra **Connections**. Các service runtime bắt nguồn từ cùng quy tắc chuẩn hóa và
   liên kết hạ tầng như quá trình provisioning. Trạng thái có lưu dữ liệu hay không nếu chưa
   rõ vẫn được giữ là chưa xác minh; sơ đồ không cấp quyền di dời cơ sở dữ liệu.
4. Nhấn **Save draft** hoặc Ctrl/Command+S. Thao tác lưu được bảo vệ trước các chỉnh sửa
   đồng thời từ phiên Console hoặc CLI khác.
5. Nhấn **Review plan** để kiểm tra các phần thêm mới, gỡ bỏ, metadata node trước/sau và
   các vấn đề gây chặn. Một kế hoạch được gắn với cấu hình hiện tại và phiên bản bản nháp
   hiện có, và sẽ hết hạn sau mười phút.
6. Nhấn **Accept target** để lưu chính xác ID kế hoạch đó. Thao tác này giữ nguyên cấu hình
   triển khai và khởi động lại mà không thay đổi. Xuất mục tiêu di động bằng **Export JSON**.

Người xem và người vận hành có thể kiểm tra không gian làm việc. Các thao tác thay đổi
trên đó hiện yêu cầu vai trò quản trị viên. Máy chủ thực thi cùng một cổng kiểm soát cho
cả Console và CLI. Định nghĩa ứng dụng, giá trị biến môi trường và thông tin xác thực SSH
không đi kèm trong tài liệu di động hay cấu hình stack dành cho người xem.

Khi có chỉnh sửa đồng thời hoặc cấu hình project thay đổi, hãy tải lại mục tiêu đã lưu
hoặc chọn **Rebase edits**. Rebase sẽ tải bản nền mới nhất đồng thời giữ lại các chỉnh
sửa của bạn ở cục bộ; sau đó hãy lưu và xem xét lại. Thao tác này không âm thầm gộp
hoặc áp dụng một kế hoạch đang xung đột. Khi đóng một trình chỉnh sửa có thay đổi chưa lưu,
hệ thống sẽ hỏi trước khi hủy bỏ các chỉnh sửa cục bộ. Các cửa sổ hẹp sử dụng hộp thoại
chiều cao đầy đủ với nội dung nằm gọn trong vùng cuộn của nó.

## Tương đương trên CLI {#cli-parity}

| Lệnh | Kết quả |
| --- | --- |
| `omnitron topology refresh` | Ghi nhận khai báo quản trị tường minh mà không cần khởi động lại workload (truyền `--release <id>` cùng một stack chính xác để kiểm tra một bản phát hành cục bộ đã chuẩn bị) |
| `omnitron topology show` | Mục tiêu đã cấu hình, mục tiêu đã chấp nhận và các khoảng trống quan sát |
| `omnitron topology export` | Tài liệu JSON di động |
| `omnitron topology draft` | Lưu bản nháp có bảo vệ phiên bản |
| `omnitron topology plan` | Kiểm tra hợp lệ và tạo kế hoạch xem xét có thời hạn |
| `omnitron topology apply` | Chấp nhận một ID kế hoạch mục tiêu tường minh; không thực thi ở runtime |

```bash
omnitron topology show sample prod
omnitron --json topology show sample prod
omnitron topology export sample prod > prod.topology.json

# Edit the exported target, then save and review it.
omnitron topology draft sample prod prod.topology.json
omnitron topology plan sample prod

# Use the explicit ID returned by plan. This accepts target intent only.
omnitron topology apply sample prod <plan-id>
```

Lệnh `topology export` thông thường ghi trực tiếp một tài liệu di động. Khi dùng `--json`,
lớp vỏ CLI chuẩn sẽ chứa tài liệu đó trong `data`; hãy trích xuất nó trước khi import.

Không gian làm việc JSON chứa `configured`, `desired`, `draft`, `plans`, `observed`,
bằng chứng dịch vụ/phụ thuộc và các lựa chọn node đã đăng ký. `configured` là cấu hình
project có thể thực thi hiện tại. `desired` là mục tiêu đã được chấp nhận, hoặc vị trí
triển khai đã cấu hình khi chưa có mục tiêu nào được chấp nhận. Hãy sử dụng sự phân biệt
này trong tự động hóa.

Tài liệu v1 di động được thiết kế gọn nhẹ có chủ đích:

```json
{
  "version": 1,
  "type": "cluster",
  "apps": ["api", "worker"],
  "nodes": [
    { "host": "app-a.example", "port": 9700, "role": "app", "apps": ["api"] },
    { "host": "app-b.example", "port": 9700, "role": "worker", "apps": ["worker"] }
  ]
}
```

Các tên phải định danh các ứng dụng đã bật. Các trường không xác định, thông tin xác thực
được nhúng trong tài liệu, node/ứng dụng trùng lặp, ứng dụng chưa được gán và các phụ thuộc
không hợp lệ đều bị từ chối. Một `dependsOn` lúc khởi động vẫn mang tính cục bộ: nó không
thể trở thành điều kiện sẵn sàng xuyên host chỉ bằng cách đặt mục tiêu của nó ở nơi khác.
Trường `port` của node là cổng RPC của daemon, không phải cổng cơ sở dữ liệu, Redis hay
gateway.

## Độ bền vững và các giới hạn {#durability-and-limits}

Bản nháp, mục tiêu đã chấp nhận và bản ghi chấp nhận tương ứng sử dụng kho lưu trữ
SQLite cục bộ của daemon. Việc so sánh phiên bản và chấp nhận dùng chung một transaction
tức thì với độ bền vững FULL WAL. Đây là độ bền vững cục bộ, không phải sự đồng thuận
đa bộ điều khiển hay sự đảm bảo chống lại việc mất máy và ổ đĩa của nó. Hãy sao lưu
trạng thái daemon như một phần của quy trình khôi phục control-plane.

Cửa sổ kế hoạch gần đây chứa hai mươi kế hoạch. Việc lặp lại một kế hoạch đã được chấp nhận
vẫn còn lưu giữ sẽ trả về kết quả trước đó của nó; một ID kế hoạch đã bị loại bỏ sẽ bị
từ chối và không bao giờ bị thực thi lại. Một kế hoạch cũ, đã hết hạn hoặc không hợp lệ
chưa được chấp nhận không thể làm thay đổi mục tiêu. Nhật ký kiểm toán PostgreSQL là một
bản ghi bổ sung có thể tìm kiếm; nó không phải là nguồn thẩm quyền để xác định việc chấp
nhận cục bộ đã được ghi nhận hay chưa.

Bộ thực thi hiện tại hỗ trợ các tập con ứng dụng theo từng node thông qua cấu hình stack
hiện có. Danh sách `nodes[].apps` tường minh có độ ưu tiên cao hơn nhãn vai trò; một danh
sách rỗng sẽ không gán tiến trình ứng dụng nào. Khi bị bỏ qua, các node cluster có vai trò
`database` hoặc `cache` vẫn giữ mặc định chỉ dành cho hạ tầng; các vị trí triển khai khác
giữ mặc định toàn bộ ứng dụng. Bộ lập kế hoạch, bộ quan sát và bộ thực thi dùng chung các
quy tắc này. Các khai báo hạ tầng vẫn được cấp phát theo từng node đã khai báo. Đây **không
phải** là việc đặt dịch vụ có chọn lọc, sao chép các cơ sở dữ liệu hiện có hay tự động
di chuyển volume của chúng.

Việc thay đổi nhãn vai trò của một node không tạo ra một cụm cơ sở dữ liệu. Việc thay thế
một host trong mục tiêu không cấp quyền tiếp quản định danh writer. Các thao tác đó đòi
hỏi những hợp đồng về tài nguyên, thực thi, fencing và khôi phục dữ liệu trong thiết kế
control-plane.
