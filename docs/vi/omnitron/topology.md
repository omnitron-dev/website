---
id: "vi/omnitron/topology"
slug: "/vi/docs/omnitron/topology"
title: "Không gian làm việc Topology"
description: "Kiểm tra vị trí triển khai vật lý và các kết nối đã cấu hình, xem xét các thay đổi mục tiêu và tách biệt ý định mục tiêu khỏi quá trình thực thi runtime."
locale: "vi"
canonicalId: "omnitron/topology"
canonicalSha256: "bb33c4d31ead08ba"
---

# Không gian làm việc Topology {#topology-workspace}

Sử dụng **Topology** để trả lời ba câu hỏi: những gì đã được khai báo, chúng đang chạy ở đâu và bằng chứng nào xác thực cho từng kết nối. Sử dụng **Workspace** để thiết kế và xem xét vị trí triển khai mục tiêu cho một project và stack.

:::note{title="Ranh giới thực thi"}
Không gian làm việc chỉ lưu giữ ý định mục tiêu. **Accept target** và `omnitron topology apply`
không làm thay đổi cấu hình project có thể thực thi, không khởi động hay dừng ứng dụng, không di chuyển
dữ liệu và không ảnh hưởng đến cơ chế tự động khôi phục (auto-resume). Quá trình triển khai stack thông thường vẫn tiếp tục sử dụng
các stack đã cấu hình của project. Một mục tiêu (target) không phải là một quá trình di chuyển runtime được chấp nhận.

Cơ chế tự động thay thế node, lập lịch fleet theo tài nguyên và chuyển đổi dự phòng cơ sở dữ liệu
được quy định trong [thiết kế control-plane chịu lỗi](./resilient-control-plane.md).
Các cơ chế này không được kích hoạt chỉ bằng việc lưu một mục tiêu.
:::

## Đọc bản đồ hạ tầng {#read-the-infrastructure-map}

Bản đồ tổng thể kết hợp danh mục tiến trình/container thực tế của daemon này với
các quan sát stack từ xa trên khắp các project đã đăng ký. Việc chọn một project hoặc stack
sẽ thu hẹp góc nhìn đó. Các thẻ replica mang định danh node vật lý: hai node chạy
cùng một ứng dụng vẫn được hiển thị là các vị trí triển khai tách biệt.

| Bằng chứng | Ý nghĩa |
| --- | --- |
| Quan sát tiến trình | Daemon sở hữu đã phản hồi với tiến trình này và trạng thái của nó |
| Quan sát container | Runtime sở hữu đã trả về trạng thái và tình trạng sức khỏe của container này |
| Endpoint đã cấu hình | Cấu hình khởi chạy ứng dụng chỉ định đích đến này |
| Phụ thuộc đã khai báo | Ứng dụng khai báo một phụ thuộc khi khởi động |
| Quan sát không xác định | Không thể đọc nguồn này; sự vắng mặt hoặc lỗi chưa được chứng minh |

Các kết nối suy ra từ cấu hình không khẳng định rằng đang có lưu lượng trực tiếp. Một endpoint
loopback chỉ kết nối tới dịch vụ trên cùng một node vật lý. Một endpoint mơ hồ
sẽ không bị gắn tùy tiện vào cơ sở dữ liệu khớp đầu tiên. Một container đã
dừng sẽ không được coi là khỏe mạnh chỉ vì lần kiểm tra sức khỏe gần nhất của nó thành công.

Các quan sát từ xa lưu giữ lỗi và thời điểm quan sát theo từng node. Một replica không thể tiếp cận
không làm xóa bỏ một replica khỏe mạnh, không biến thành một danh mục trống và không bị tính là
một ứng dụng đã xác nhận dừng. Các bản tóm tắt ứng dụng logic có thể bị suy giảm trạng thái trong khi
trình kiểm tra node giải thích vị trí triển khai nào không thể đọc được.

Việc kéo thả đồ thị chỉ thay đổi bố cục hiển thị. Chức năng tìm kiếm, chế độ xem đồ thị/danh sách, trình kiểm tra kết nối
và [điều hướng bằng bàn phím](./console.md#topology) vẫn khả dụng mà không
làm chỉnh sửa ý định triển khai.

## Cô lập dịch vụ ứng dụng {#application-service-isolation}

Topology tiến trình là đồ thị RPC cục bộ bên trong một lần khởi chạy ứng dụng. Mỗi
ứng dụng khai báo `topology.expose` hoặc `topology.access` sẽ nhận được ngữ cảnh
Netron gốc và trình lắng nghe Unix riêng tư, thuộc quyền sở hữu của process owner
thường trú. Không gian tên quản lý của backend được tách biệt riêng.

Hai project, stack hoặc instance có thể công khai cùng một tên và phiên bản dịch vụ
mà không dùng chung provider. Ví dụ, `sample/dev/quotes` và
`sample/test/quotes` đều có thể công khai `CollectorWorker`; mỗi consumer phân giải
worker thuộc về chính ứng dụng của mình thông qua `createToken('topology:CollectorWorker')`.
Không cần đổi tên dịch vụ hay cấu hình thêm không gian tên.

Trong một ứng dụng, mỗi cặp tên/phiên bản dịch vụ chỉ có một provider được khai báo.
Provider thứ hai sẽ gây ra lỗi khởi động; Omnitron không bao giờ âm thầm thay thế
provider khác. Các pool proxy giữ nguyên cơ chế cân bằng tải PM, và các singleton proxy phân giải
tiến trình con hiện tại sau khi khởi động lại mà không thay thế định nghĩa dịch vụ của các consumer.

Các bước kiểm tra khám phá có giới hạn tương tự cũng áp dụng cho cả pool và tiến trình đơn lẻ. Một ứng dụng
vẫn giữ trạng thái `starting` cho đến khi các tiến trình con đã khai báo của nó khởi động xong và quá trình công bố provider
hoàn tất; chỉ một tiến trình con sẵn sàng không thể tuyên bố một ứng dụng chưa hoàn tất là đã trực tuyến. Các dịch vụ có thể gọi
bị thiếu, metadata không hợp lệ và lỗi RPC đều giữ lại tên ứng dụng và
tên provider trong lỗi khởi động. Việc kiểm tra qua CLI và chi tiết ứng dụng trên Console
đều đọc cùng một lỗi đã được ghi nhận này. Quá trình khởi động thất bại sẽ giải phóng tài nguyên của lần khởi chạy đó;
phần dọn dẹp chưa hoàn tất vẫn được giữ quyền sở hữu và có thể thử lại thay vì bị
báo cáo là đã dừng thành công.

Việc dừng hoặc build lại một ứng dụng chỉ đóng trình lắng nghe và các provider của riêng ứng dụng đó.
Quá trình chuyển giao backend (backend handoff) bảo toàn các ngữ cảnh do owner nắm giữ này. Các SDK ứng dụng đã đóng gói hiện có
vẫn tiếp tục sử dụng hợp đồng bootstrap và API `topology.access` của chúng. Một owner cũ hơn
phải được nâng cấp để có được sự cô lập này; năng lực này được báo cáo là
`applicationTopology@1`, và việc nâng cấp owner đòi hỏi một lần khởi động lại ứng dụng có kế hoạch.

Các kết nối có chủ đích tới dịch vụ công khai của một ứng dụng khác phải sử dụng một
endpoint Netron tường minh. Một phép tra cứu ngang hàng thuần túy không bao giờ dự phòng sang ứng dụng khác hoặc
sang socket quản lý. Các thư mục Unix dùng quyền `0700` và các socket dùng quyền `0600`;
điều này tách biệt các không gian tên định tuyến, trong khi tài khoản hệ điều hành và container cung cấp
sự cô lập giữa các workload không tin cậy lẫn nhau.

## Độ phủ khai báo {#declaration-coverage}

Mở **Declarations** cho project đã chọn để làm mới metadata bootstrap
được bản đồ sử dụng. Thao tác quản trị này đọc từng bootstrap duy nhất trong một
tiến trình riêng biệt và ghi nhận các khai báo `requires` cùng `omnitronConfig` của nó vào
kho lưu trữ SQLite của daemon. Thao tác này không gọi các hook vòng đời ứng dụng hay khởi động
stack. Quá trình import có thể thực thi mã project đáng tin cậy: việc làm mới là một thao tác quản trị tường minh,
trong khi các lượt đọc của người xem thông thường không bao giờ import mã bootstrap.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

Cửa sổ thời gian đọc được giới hạn ở mức 30 giây cho mỗi bootstrap và 90 giây trên toàn
project. Một khai báo bị lỗi hoặc không đọc được sẽ giữ lại snapshot trước đó cùng một
cảnh báo độ phủ hiển thị rõ; CLI sẽ thoát với mã khác không đối với kết quả không đầy đủ. Hãy làm mới sau khi build lại
ứng dụng hoặc thay đổi các phụ thuộc của chúng. Lỗi hết thời gian chờ HTTP không phải là lệnh hủy:
hãy tải lại bản đồ để kiểm tra độ phủ đã được ghi nhận trước khi thử lại.

Mở rộng mục **declarations available** bên dưới thanh công cụ để kiểm tra nguồn
và thời điểm thu thập của từng ứng dụng. Đồ thị JSON và lệnh `topology show` đều hiển thị cùng độ phủ này:

| Nguồn | Ý nghĩa |
| --- | --- |
| `entry` | Không có bootstrap; các phụ thuộc đến từ entry ứng dụng đã cấu hình |
| `launch` | Khai báo được execution owner thu thập khi tải ứng dụng này |
| `snapshot` | Khai báo được lưu trữ bền vững từ một lần làm mới tường minh hoặc chuẩn bị stack |
| `memory` | Metadata tương thích chỉ khả dụng trong bộ nhớ đệm/checkpoint của tiến trình trước đó |
| `missing` | Không có khai báo bootstrap; chỉ riêng cấu hình tường minh là không đủ để đạt độ phủ đầy đủ |

Một owner mới sẽ mang theo các khai báo khi khởi chạy (launch declarations) xuyên suốt các lần chuyển giao backend. Các snapshot được lưu trữ bền vững
cũng tồn tại qua một lần khởi động lại lạnh (cold restart) của backend. Đồ thị báo cáo tệp bootstrap đã thu thập bị thay đổi hoặc bị thiếu
mà không cần thực thi nó. Giá trị băm của nó bao phủ tệp bootstrap nguồn/đã biên dịch
được chọn, **không bao gồm toàn bộ cây phụ thuộc được import**. Snapshot không phải là
trình theo dõi mã liên tục hay bằng chứng về các kết nối đang hoạt động. Lỗi, nguồn và thời điểm thu thập
vẫn hiển thị rõ ràng thay vì biến một phụ thuộc chưa rõ thành một phụ thuộc vắng mặt.
Các bản ghi khai báo riêng tư nằm lại trong kho lưu trữ của daemon; phản hồi dành cho người xem chỉ chứa
định danh endpoint đã được làm sạch, bằng chứng phụ thuộc và độ phủ, tuyệt đối không chứa giá trị biến môi trường
hay thông tin xác thực.

## Thiết kế một mục tiêu {#design-a-target}

1. Chọn một project và stack, sau đó mở **Workspace**.
2. Trong **Placement**, chọn các ứng dụng project đang được bật và gán chúng vào
   các fleet node đã đăng ký (`availableNodes[].draining` đánh dấu các node đang bị tạm giữ
   phân bổ Fleet). Khi stack khai báo `capacity`, bảng **Replica capacity**
   sẽ so sánh số lượng replica đã cấu hình, sẵn sàng và theo kế hoạch với ngân sách lưu lượng,
   đồng thời cung cấp nút **Add replicas to draft** cho các node đủ điều kiện. Một mục tiêu cục bộ (local target) không có
   node từ xa; một mục tiêu từ xa (remote target) có một node; một mục tiêu cụm (cluster target) có một hoặc nhiều node.
3. Kiểm tra **Connections**. Các runtime dịch vụ bắt nguồn từ cùng các quy tắc chuẩn hóa
   và ràng buộc hạ tầng như quá trình cấp phát (provisioning). Trạng thái lưu trữ dữ liệu chưa xác định (unknown statefulness) vẫn ở trạng thái
   chưa được xác minh; sơ đồ không cấp quyền di dời cơ sở dữ liệu.
4. Nhấn **Save draft** hoặc tổ hợp phím Ctrl/Command+S. Thao tác lưu được bảo vệ chống lại các chỉnh sửa
   đồng thời từ một phiên Console hoặc CLI khác.
5. Nhấn **Review plan** để kiểm tra các phần thêm mới, gỡ bỏ, metadata node trước/sau và các vấn đề gây chặn. Một kế hoạch được
   gắn kết với cấu hình hiện tại và phiên bản bản nháp, đồng thời sẽ hết hạn sau mười phút.
6. **Accept target** lưu giữ chính xác ID kế hoạch đó. Thao tác này giữ nguyên cấu hình triển khai và khởi động lại
   mà không thay đổi gì. Xuất mục tiêu di động bằng **Export JSON**.

Người xem (viewer) và người vận hành (operator) có thể kiểm tra không gian làm việc. Các thao tác thay đổi trạng thái hiện yêu cầu
vai trò quản trị viên (administrator). Máy chủ thực thi cùng một cổng kiểm soát này cho cả Console và CLI.
Định nghĩa ứng dụng, giá trị biến môi trường và thông tin xác thực SSH không đi kèm trong
tài liệu di động hay cấu hình stack dành cho người xem.

Khi có chỉnh sửa đồng thời hoặc cấu hình project thay đổi, hãy tải lại mục tiêu đã lưu hoặc
chọn **Rebase edits**. Thao tác rebase tải nền tảng mới nhất trong khi vẫn bảo toàn các chỉnh sửa của bạn
cục bộ; hãy lưu và xem xét lại. Thao tác này không âm thầm hợp nhất hay áp dụng một kế hoạch xung đột.
Việc đóng trình chỉnh sửa đang có thay đổi chưa lưu sẽ hỏi xác nhận trước khi hủy bỏ các chỉnh sửa cục bộ. Các cửa sổ hẹp sử dụng
hộp thoại toàn chiều cao với nội dung nằm gọn bên trong vùng cuộn của nó.

## Tương đương trên CLI {#cli-parity}

| Lệnh | Kết quả |
| --- | --- |
| `omnitron topology refresh` | Thu thập khai báo quản trị tường minh mà không cần khởi động lại workload (truyền `--release <id>` cùng một stack chính xác để kiểm tra một bản phát hành cục bộ đã chuẩn bị) |
| `omnitron topology capacity` | So sánh chính sách `capacity` đã khai báo của stack với các replica đã cấu hình/sẵn sàng/theo kế hoạch (truyền `--draft` để đưa các phần bổ sung đủ điều kiện vào bản nháp) |
| `omnitron topology show` | Mục tiêu đã cấu hình, mục tiêu đã chấp nhận và các khoảng trống quan sát |
| `omnitron topology export` | Tài liệu JSON di động |
| `omnitron topology draft` | Lưu bản nháp có bảo vệ phiên bản |
| `omnitron topology plan` | Xác thực và kế hoạch xem xét có thời hạn |
| `omnitron topology apply` | Chấp nhận một ID kế hoạch mục tiêu tường minh; không thực thi runtime |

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

Lệnh `topology export` thông thường ghi trực tiếp một tài liệu di động. Khi dùng với `--json`,
lớp vỏ chuẩn của CLI sẽ chứa tài liệu đó trong trường `data`; hãy trích xuất nó trước khi import.

Không gian làm việc JSON chứa `configured`, `desired`, `draft`, `plans`, `observed`,
tùy chọn `capacity` (`CapacityReport`), bằng chứng dịch vụ/phụ thuộc và các lựa chọn node đã đăng ký
(`availableNodes[]`, bao gồm cả `draining`). `configured` là cấu hình
project có thể thực thi hiện tại. `desired` là mục tiêu đã được chấp nhận, hoặc vị trí triển khai đã cấu hình
khi chưa có mục tiêu nào được chấp nhận. Hãy sử dụng sự phân biệt này trong tự động hóa.

Tài liệu di động v1 được thiết kế tinh gọn một cách có chủ đích:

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

Các tên gọi phải định danh những ứng dụng đang được bật. Các trường không xác định, thông tin xác thực nhúng trong
tài liệu, node/ứng dụng trùng lặp, ứng dụng chưa được gán và các phụ thuộc không hợp lệ
đều bị từ chối. Một `dependsOn` khi khởi động vẫn mang tính cục bộ: nó không thể trở thành trạng thái sẵn sàng liên máy chủ
chỉ bằng cách đặt mục tiêu của nó ở nơi khác. `port` của node là cổng RPC của daemon,
không phải cổng cơ sở dữ liệu, Redis hay gateway.

## Độ bền và giới hạn {#durability-and-limits}

Các bản nháp, đích đã chấp nhận và bản ghi chấp nhận tương ứng đều sử dụng kho lưu trữ SQLite cục bộ của daemon. Việc so sánh bản sửa đổi và chấp nhận dùng chung một giao dịch tức thời với độ bền FULL WAL. Đây là độ bền cục bộ, không phải đồng thuận đa bộ điều khiển hay sự đảm bảo trước rủi ro mất máy và ổ đĩa của nó. Hãy sao lưu trạng thái của daemon như một phần trong quy trình khôi phục mặt phẳng điều khiển.

Cửa sổ kế hoạch gần đây chứa hai mươi kế hoạch. Việc lặp lại một kế hoạch đã chấp nhận còn được giữ lại sẽ trả về kết quả trước đó của nó; một ID kế hoạch đã bị loại bỏ sẽ bị từ chối và không bao giờ được thực thi lại. Một kế hoạch chưa chấp nhận đã cũ, hết hạn hoặc không hợp lệ không thể thay đổi đích. Bản ghi kiểm tra trên PostgreSQL là một bản ghi bổ sung phục vụ tìm kiếm; nó không phải là nguồn xác thực quyết định việc chấp nhận cục bộ đã được ghi nhận hay chưa.

Bộ thực thi hiện tại hỗ trợ các tập con ứng dụng theo từng nút thông qua cấu hình stack hiện có. Danh sách `nodes[].apps` được khai báo tường minh sẽ được ưu tiên hơn nhãn vai trò; một danh sách rỗng sẽ không gán bất kỳ tiến trình ứng dụng nào. Khi bị lược bỏ, các nút trong cụm có vai trò `database` hoặc `cache` vẫn giữ mặc định chỉ dành cho hạ tầng; các vị trí bố trí khác vẫn giữ mặc định toàn bộ ứng dụng. Bộ lập kế hoạch, bộ quan sát và bộ thực thi dùng chung các quy tắc này. Các khai báo hạ tầng vẫn được cấp phát theo từng nút đã khai báo. Đây **không** phải là việc đặt dịch vụ có chọn lọc, sao chép các cơ sở dữ liệu hiện có, hay tự động di chuyển các volume của chúng.

Việc thay đổi nhãn vai trò của một nút không tạo ra một cụm cơ sở dữ liệu. Việc thay thế một máy chủ trong đích không cấp quyền tiếp quản danh tính nút ghi (writer). Các thao tác đó đòi hỏi các hợp đồng về tài nguyên, thực thi, cô lập nút (fencing) và khôi phục dữ liệu trong thiết kế của mặt phẳng điều khiển.
