---
id: "vi/omnitron/topology"
slug: "/vi/docs/omnitron/topology"
title: "Không gian làm việc Topology"
description: "Kiểm tra vị trí triển khai vật lý và các kết nối đã cấu hình, xem xét thay đổi mục tiêu, đồng thời tách biệt ý định mục tiêu khỏi quá trình thực thi lúc chạy."
locale: "vi"
canonicalId: "omnitron/topology"
canonicalSha256: "fcadca3a64a353dd"
---

# Không gian làm việc Topology {#topology-workspace}

Sử dụng **Topology** để trả lời ba câu hỏi: những gì đã được khai báo, chúng đang chạy ở đâu và bằng chứng nào xác nhận cho từng kết nối. Sử dụng **Workspace** để thiết kế và xem xét vị trí đặt mục tiêu (target placement) cho một dự án và stack.

:::note{title="Ranh giới thực thi"}
Không gian làm việc lưu ý định mục tiêu. **Accept target** và `omnitron topology apply` không thay đổi cấu hình thực thi của dự án, không khởi động hay dừng ứng dụng, không di chuyển dữ liệu và không ảnh hưởng đến cơ chế tự động khôi phục (auto-resume). Việc triển khai stack thông thường vẫn tiếp tục sử dụng các stack đã cấu hình của dự án. Một mục tiêu không phải là một quá trình di chuyển runtime đã được chấp thuận.

Cơ chế tự động thay thế nút, lập lịch cụm dựa trên tài nguyên và chuyển đổi dự phòng cơ sở dữ liệu được đặc tả trong [thiết kế control-plane có khả năng phục hồi](./resilient-control-plane.md). Các tính năng này không được bật chỉ bằng cách lưu một mục tiêu.
:::

## Đọc bản đồ hạ tầng {#read-the-infrastructure-map}

Bản đồ tổng thể kết hợp danh mục tiến trình/container thực tế của daemon này với các quan sát stack từ xa trên các dự án đã đăng ký. Việc chọn một dự án hoặc stack sẽ thu hẹp góc nhìn đó. Thẻ bản sao (replica card) mang danh tính nút vật lý: hai nút chạy cùng một ứng dụng vẫn là các vị trí đặt tách biệt.

| Bằng chứng | Ý nghĩa |
| --- | --- |
| Quan sát tiến trình (Process observation) | Daemon sở hữu đã phản hồi cùng với tiến trình này và trạng thái của nó |
| Quan sát container (Container observation) | Runtime sở hữu đã trả về trạng thái và tình trạng hoạt động (health) của container này |
| Endpoint đã cấu hình (Configured endpoint) | Cấu hình khởi chạy ứng dụng chỉ định đích đến này |
| Phần phụ thuộc đã khai báo (Declared dependency) | Ứng dụng khai báo một phần phụ thuộc khi khởi động |
| Quan sát không xác định (Unknown observation) | Không thể đọc nguồn này; chưa chứng minh được sự vắng mặt hay lỗi |

Các kết nối suy ra từ cấu hình không khẳng định rằng đang có lưu lượng truy cập thực tế. Một loopback endpoint chỉ kết nối tới dịch vụ trên cùng một nút vật lý. Một endpoint mơ hồ sẽ không bị gắn tùy tiện vào cơ sở dữ liệu khớp đầu tiên. Một container đã dừng không được coi là khỏe mạnh (healthy) chỉ vì lần kiểm tra tình trạng cuối cùng của nó thành công.

Các quan sát từ xa giữ lại lỗi theo từng nút và thời điểm quan sát. Một bản sao không thể truy cập không làm xóa sổ một bản sao đang khỏe mạnh, không biến thành danh mục rỗng và cũng không bị tính là ứng dụng đã xác nhận dừng. Phần tóm tắt ứng dụng logic có thể ở trạng thái suy giảm (degraded) trong khi trình kiểm tra nút giải thích rõ vị trí đặt nào đã không thể đọc được.

Việc kéo thả đồ thị chỉ thay đổi bố cục hiển thị. Chức năng tìm kiếm, chế độ xem đồ thị/danh sách, trình kiểm tra kết nối và [điều hướng bằng bàn phím](./console.md#topology) vẫn khả dụng mà không làm chỉnh sửa ý định triển khai.

## Cô lập dịch vụ ứng dụng {#application-service-isolation}

Topology tiến trình là đồ thị RPC cục bộ bên trong một lần khởi chạy ứng dụng. Mỗi ứng dụng khai báo `topology.expose` hoặc `topology.access` sẽ nhận được ngữ cảnh Netron gốc riêng và một Unix listener riêng tư, do chủ sở hữu tiến trình thường trú (resident process owner) nắm giữ. Không gian tên quản lý của backend là tách biệt.

Hai dự án, stack hoặc phiên bản có thể công khai cùng một tên và phiên bản dịch vụ mà không dùng chung provider. Ví dụ: `sample/dev/quotes` và `sample/test/quotes` đều có thể công khai `CollectorWorker`; mỗi consumer phân giải worker thuộc chính ứng dụng của mình thông qua `createToken('topology:CollectorWorker')`. Không cần đổi tên dịch vụ hay cấu hình thêm không gian tên.

Bên trong một ứng dụng, mỗi cặp tên/phiên bản dịch vụ chỉ có một provider được khai báo. Provider thứ hai sẽ gây lỗi khởi động; Omnitron không bao giờ âm thầm thay thế một provider khác. Các pool proxy giữ nguyên cơ chế cân bằng tải của PM, còn các singleton proxy phân giải tiến trình con hiện tại sau khi khởi động lại mà không thay thế định nghĩa dịch vụ của các consumer.

Các kiểm tra khám phá có giới hạn tương tự cũng áp dụng cho pool và tiến trình đơn. Một ứng dụng vẫn ở trạng thái `starting` cho đến khi các tiến trình con đã khai báo khởi động xong và việc công bố provider hoàn tất; chỉ một tiến trình con sẵn sàng không thể tự công bố một ứng dụng chưa hoàn tất là trực tuyến. Các dịch vụ có thể gọi bị thiếu, metadata không hợp lệ và lỗi RPC đều giữ lại tên ứng dụng và tên provider trong lỗi khởi động. Kiểm tra qua CLI và chi tiết ứng dụng trên Console cùng đọc một bản ghi lỗi giống nhau. Quá trình khởi động thất bại sẽ giải phóng tài nguyên của lần khởi chạy đó; phần dọn dẹp chưa hoàn tất vẫn thuộc quyền sở hữu và có thể thử lại thay vì bị báo cáo là đã dừng thành công.

Việc dừng hoặc build lại một ứng dụng chỉ đóng listener và các provider của riêng ứng dụng đó. Quá trình chuyển giao backend (backend handoff) bảo toàn các ngữ cảnh do chủ sở hữu nắm giữ này. Các SDK ứng dụng đã đóng gói hiện có vẫn tiếp tục sử dụng hợp đồng bootstrap và API `topology.access` của chúng. Chủ sở hữu cũ hơn phải được nâng cấp để có khả năng cô lập này; năng lực này được báo cáo dưới dạng `applicationTopology@1`, và việc nâng cấp chủ sở hữu đòi hỏi một lần khởi động lại ứng dụng có kế hoạch.

Các kết nối có chủ đích tới dịch vụ công khai của một ứng dụng khác sử dụng một endpoint Netron tường minh. Một phép tra cứu ngang hàng trần (bare sibling lookup) không bao giờ dự phòng sang ứng dụng khác hoặc sang socket quản lý. Các thư mục Unix dùng quyền `0700` và socket dùng quyền `0600`; điều này phân tách các không gian tên định tuyến, trong khi tài khoản hệ điều hành và container cung cấp sự cô lập giữa các khối lượng công việc không tin cậy lẫn nhau.

## Mức độ bao phủ khai báo {#declaration-coverage}

Mở **Declarations** cho dự án đã chọn để làm mới metadata bootstrap mà bản đồ sử dụng. Thao tác quản trị này đọc từng bootstrap duy nhất trong một tiến trình riêng biệt và ghi nhận các khai báo `requires` và `omnitronConfig` của nó vào kho lưu trữ SQLite của daemon. Thao tác này không gọi các hook vòng đời của ứng dụng hay khởi động stack. Việc import có thể thực thi mã dự án đáng tin cậy: làm mới là một thao tác quản trị tường minh, trong khi các lượt đọc của người xem thông thường không bao giờ import mã bootstrap.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
omnitron --json project topology sample --stack prod
```

Cửa sổ đọc bị giới hạn ở mức 30 giây cho mỗi bootstrap và 90 giây trên toàn dự án. Một khai báo bị lỗi hoặc chưa đọc được sẽ giữ lại bản chụp (snapshot) trước đó cùng cảnh báo mức độ bao phủ hiển thị rõ; CLI trả về mã thoát khác 0 cho kết quả chưa đầy đủ. Hãy làm mới sau khi build lại ứng dụng hoặc thay đổi các phần phụ thuộc của chúng. Lỗi hết thời gian chờ HTTP (HTTP timeout) không phải là một lệnh hủy: hãy tải lại bản đồ để kiểm tra mức độ bao phủ đã ghi nhận trước khi thử lại.

Mở rộng mục **declarations available** bên dưới thanh công cụ để kiểm tra nguồn và thời điểm thu thập của từng ứng dụng. Đồ thị JSON và `topology show` cung cấp cùng mức độ bao phủ đó:

| Nguồn | Ý nghĩa |
| --- | --- |
| `entry` | Không có bootstrap; các phần phụ thuộc đến từ entry ứng dụng đã cấu hình |
| `launch` | Khai báo được chủ sở hữu thực thi thu thập khi nạp ứng dụng này |
| `snapshot` | Khai báo được lưu bền vững từ một lần làm mới tường minh hoặc chuẩn bị stack |
| `memory` | Metadata tương thích chỉ có sẵn trong bộ nhớ đệm/checkpoint của tiến trình trước đó |
| `missing` | Không có khai báo bootstrap; chỉ riêng cấu hình tường minh là không đủ để bao phủ toàn bộ |

Một chủ sở hữu mới mang theo các khai báo khi khởi chạy (`launch`) xuyên suốt các lần chuyển giao backend. Các bản chụp lưu bền vững (`snapshot`) cũng tồn tại qua một lần khởi động lại nguội (cold restart) của backend. Đồ thị báo cáo tệp bootstrap đã thu thập bị thay đổi hoặc bị thiếu mà không thực thi tệp đó. Mã băm (hash) của nó bao phủ tệp bootstrap nguồn/đã biên dịch được chọn, **không phải toàn bộ cây phần phụ thuộc được import**. Một bản chụp không phải là trình theo dõi mã liên tục hay bằng chứng cho các kết nối đang hoạt động. Lỗi, nguồn và thời điểm thu thập vẫn hiển thị thay vì biến một phần phụ thuộc không xác định thành một phần phụ thuộc vắng mặt. Các bản ghi khai báo riêng tư được giữ trong kho lưu trữ của daemon; phản hồi cho người xem chứa danh tính endpoint đã làm sạch, bằng chứng phụ thuộc và mức độ bao phủ, không bao giờ chứa giá trị biến môi trường hay thông tin xác thực.

## Thiết kế một mục tiêu {#design-a-target}

1. Chọn một dự án và stack, sau đó mở **Workspace**.
2. Trong **Placement**, chọn các ứng dụng đã bật của dự án và gán chúng vào các nút cụm (fleet node) đã đăng ký. Mục tiêu cục bộ (local target) không có nút từ xa; mục tiêu từ xa (remote target) có một nút; mục tiêu cụm (cluster target) có một hoặc nhiều nút.
3. Kiểm tra **Connections**. Các runtime dịch vụ đến từ cùng các quy tắc chuẩn hóa và ràng buộc hạ tầng như khi cấp phát (provisioning). Trạng thái có lưu dữ liệu (statefulness) chưa xác định vẫn giữ nguyên là chưa được xác minh; sơ đồ không cấp quyền di dời cơ sở dữ liệu.
4. Nhấn **Save draft** hoặc Ctrl/Command+S. Thao tác lưu được bảo vệ trước các chỉnh sửa đồng thời từ một phiên Console hoặc CLI khác.
5. Nhấn **Review plan** để kiểm tra các phần thêm mới, gỡ bỏ, metadata nút trước/sau và các vấn đề gây chặn. Một kế hoạch được gắn với cấu hình hiện tại cùng phiên bản bản nháp (draft revision) và sẽ hết hạn sau mười phút.
6. **Accept target** lưu chính xác ID kế hoạch đó. Thao tác này giữ nguyên cấu hình triển khai và khởi động lại. Xuất mục tiêu di động bằng **Export JSON**.

Người xem (viewer) và người vận hành (operator) có thể kiểm tra không gian làm việc. Các thao tác thay đổi trạng thái hiện yêu cầu vai trò quản trị viên (administrator). Máy chủ thực thi cùng cơ chế kiểm soát này cho cả Console và CLI. Định nghĩa ứng dụng, giá trị biến môi trường và thông tin xác thực SSH không đi kèm trong tài liệu di động hay cấu hình stack phía người xem.

Khi có chỉnh sửa đồng thời hoặc cấu hình dự án thay đổi, hãy tải lại mục tiêu đã lưu hoặc chọn **Rebase edits**. Rebase tải nền tảng mới nhất trong khi giữ lại các chỉnh sửa cục bộ của bạn; sau đó hãy lưu và xem xét lại. Thao tác này không âm thầm hợp nhất hay áp dụng một kế hoạch xung đột. Khi đóng trình soạn thảo đang có thay đổi chưa lưu, hệ thống sẽ hỏi xác nhận trước khi hủy bỏ các chỉnh sửa cục bộ. Các cửa sổ hẹp sử dụng hộp thoại toàn chiều cao với nội dung nằm gọn trong vùng cuộn của nó.

## Tương đương trên CLI {#cli-parity}

| Lệnh | Kết quả |
| --- | --- |
| `omnitron topology refresh` | Thu thập khai báo quản trị tường minh mà không khởi động lại workload |
| `omnitron topology show` | Mục tiêu đã cấu hình, mục tiêu đã chấp nhận và các khoảng trống quan sát |
| `omnitron topology export` | Tài liệu JSON di động |
| `omnitron topology draft` | Lưu bản nháp có bảo vệ phiên bản |
| `omnitron topology plan` | Xác thực và tạo kế hoạch xem xét có thời hạn |
| `omnitron topology apply` | Chấp nhận một ID kế hoạch mục tiêu tường minh; không thực thi lúc chạy |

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

Lệnh `topology export` thông thường ghi trực tiếp tài liệu di động. Với `--json`, cấu trúc bọc CLI chuẩn chứa tài liệu đó trong `data`; hãy trích xuất trường này trước khi import.

Không gian làm việc JSON chứa `configured`, `desired`, `draft`, `plans`, `observed`, bằng chứng dịch vụ/phụ thuộc và các lựa chọn nút đã đăng ký. `configured` là cấu hình dự án có thể thực thi hiện tại. `desired` là mục tiêu đã chấp nhận, hoặc vị trí đặt đã cấu hình khi chưa có mục tiêu nào được chấp nhận. Hãy sử dụng sự phân biệt này trong tự động hóa.

Tài liệu v1 di động được thiết kế tinh gọn một cách có chủ đích:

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

Các tên phải xác định các ứng dụng đã bật. Các trường không xác định, thông tin xác thực nhúng trong tài liệu, nút/ứng dụng trùng lặp, ứng dụng chưa được gán và các phần phụ thuộc không hợp lệ đều bị từ chối. Một `dependsOn` khi khởi động vẫn mang tính cục bộ: nó không thể trở thành điều kiện sẵn sàng xuyên máy chủ chỉ bằng cách đặt mục tiêu của nó ở nơi khác. Trường `port` của nút là cổng RPC của daemon, không phải cổng cơ sở dữ liệu, Redis hay gateway.

## Tính bền vững và các giới hạn {#durability-and-limits}

Bản nháp, mục tiêu đã chấp nhận và bản ghi chấp nhận tương ứng sử dụng kho lưu trữ SQLite cục bộ của daemon. Việc so sánh phiên bản và chấp nhận dùng chung một giao dịch tức thời (immediate transaction) với độ bền WAL mức FULL. Đây là độ bền vững cục bộ, không phải sự đồng thuận đa bộ điều khiển (multi-controller consensus) hay sự đảm bảo chống mất máy và ổ đĩa. Hãy sao lưu trạng thái daemon như một phần của quy trình khôi phục control-plane.

Cửa sổ kế hoạch gần đây chứa hai mươi kế hoạch. Việc lặp lại một kế hoạch đã chấp nhận còn được giữ lại sẽ trả về kết quả trước đó; một ID kế hoạch đã bị đẩy khỏi bộ đệm sẽ bị từ chối, không bao giờ được thực thi lại. Một kế hoạch đã cũ, hết hạn hoặc chưa được chấp nhận và không hợp lệ không thể làm thay đổi mục tiêu. Bản ghi kiểm toán PostgreSQL là một hồ sơ bổ sung có thể tìm kiếm; nó không phải là nguồn chân lý quyết định việc chấp nhận cục bộ đã được commit hay chưa.

Trình thực thi hiện tại hỗ trợ các tập con ứng dụng theo từng nút thông qua cấu hình stack hiện có. Một danh sách `nodes[].apps` tường minh được ưu tiên hơn nhãn vai trò (role label); một danh sách rỗng sẽ không gán tiến trình ứng dụng nào. Khi bị bỏ qua, các nút cụm có vai trò `database` hoặc `cache` giữ nguyên mặc định chỉ hạ tầng của chúng; các vị trí đặt khác giữ nguyên mặc định toàn bộ ứng dụng. Trình lập kế hoạch, trình quan sát và trình thực thi cùng chia sẻ các quy tắc này. Các khai báo hạ tầng vẫn được cấp phát theo từng nút đã khai báo. Đây **không phải** là việc đặt dịch vụ có chọn lọc, sao chép cơ sở dữ liệu hiện có hay tự động di chuyển các volume của chúng.

Việc thay đổi nhãn vai trò của một nút không tạo ra một cụm cơ sở dữ liệu. Việc thay thế một máy chủ trong mục tiêu không cấp quyền tiếp quản danh tính nút ghi (writer identity). Các thao tác đó đòi hỏi các hợp đồng về tài nguyên, thực thi, cô lập nút lỗi (fencing) và khôi phục dữ liệu trong thiết kế control-plane.
