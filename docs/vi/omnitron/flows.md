---
id: "vi/omnitron/flows"
slug: "/vi/docs/omnitron/flows"
title: "Luồng sự kiện"
description: "Quan sát máy chủ, mô hình hóa quyết định và gửi thông báo, tác vụ bảo trì đã được duyệt hoặc công việc cho thành viên Studio."
locale: "vi"
canonicalId: "omnitron/flows"
canonicalSha256: "92261f111f655c4a"
---

# Luồng sự kiện {#event-flows}

Một luồng biến quan sát thành quyết định trên controller sở hữu không gian làm việc. Quản trị viên có thể vẽ luồng đó trong **Flows**. Trưởng nhóm Studio có thể đề xuất cùng đồ thị đó trong phòng nhóm. Cả hai đều mở trong cùng trình soạn thảo, với cùng danh mục thành phần, trình xác thực và bản xem trước sự kiện mẫu.

:::info{title="Khả dụng"}
Omnitron 0.4.15 tích hợp sẵn trình soạn thảo và runtime của controller. Hãy thử trình giám sát đĩa bên dưới với một sự kiện mẫu trước khi kích hoạt trên máy chủ.
:::

Điểm truy cập công khai `@omnitron-dev/omnitron/flows` cung cấp các kiểu đồ thị, xác thực, registry và trình đánh giá xem trước được sử dụng bởi trình soạn thảo. Bản xem trước tính toán các nút đã đi qua và các hiệu ứng được đề xuất. Việc kích hoạt cho phép controller thực thi các hiệu ứng đó. [Chỉ mục API](../reference/api-index.mdx)

## Xây dựng trình giám sát dung lượng đĩa {#disk-space}

Bắt đầu với mẫu dung lượng đĩa. Chọn một phân vùng trên controller, thiết lập chu kỳ và nhập ngưỡng thấp cùng ngưỡng phục hồi cao hơn. Các đầu ra mặc định ghi nhận một thông báo cục bộ khi dung lượng xuống thấp và một thông báo khác khi phục hồi.

Ví dụ được ghi lại bên dưới đi vào trạng thái thấp dưới 10 GiB và phục hồi ở mức 12 GiB. Di chuyển qua các quan sát để xem khi nào cần thực hiện hành động. Các mẫu này được đánh giá bởi flow engine của Omnitron.

<DiskFlowTrace hydrate="visible" locale="vi" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Chọn nguồn, nhập sự kiện mẫu và kiểm tra các kết nối được tô sáng. Bản xem trước liệt kê dữ liệu và hiệu ứng sẽ đi tới từng đích. Lưu bản nháp, kiểm tra không gian làm việc đích và kích hoạt phiên bản sửa đổi đã được duyệt của nó. Controller ghi lại các quan sát và lượt gửi tiếp theo vào lịch sử cục bộ của mình. Người vận hành dự án có thể xem trước đề xuất của nhóm và sử dụng **Submit for administrator review** để chia sẻ định nghĩa của đề xuất đó với các quản trị viên của controller này. Dự án và stack xác định nơi bản nháp xuất hiện và những hành động nào nó có thể nhắm tới. Người vận hành nhận được biên nhận cho phiên bản sửa đổi đó. Phòng riêng, các cuộc hội thoại với nhà cung cấp và trình kết nối vẫn thuộc về nhóm. Quản trị viên mở bản nháp đã gửi trong không gian làm việc đích và xem xét trước khi kích hoạt.

## Chọn hành động {#actions}

| Thành phần | Kết quả |
| --- | --- |
| Thông báo cục bộ | Ghi nhận một thông báo hiển thị cho người vận hành trong không gian làm việc của luồng. |
| Giao tác vụ Studio | Gửi công việc được cấu hình tới nhóm và thành viên cụ thể. Lượt gửi sẽ định danh lượt xử lý (turn) tạo ra. |
| Yêu cầu duyệt pipeline | Chuẩn bị phiên bản sửa đổi pipeline đã chọn để quản trị viên kiểm tra. |
| Chạy pipeline phát hành đã duyệt | Khởi chạy pipeline bảo trì dự án đã ghim bằng các bước phát hành cục bộ có giới hạn. Dữ liệu đọc từ đĩa và các thông điệp đến không bao giờ trở thành tham số lệnh. |

Để tự động hóa việc dọn dẹp, trước tiên hãy xuất bản và thẩm định một tác vụ bảo trì dự án biết rõ dữ liệu nào thuộc quyền sở hữu của nó. Gắn pipeline phát hành cục bộ và phiên bản sửa đổi của tác vụ đó vào nhánh thấp. Tín hiệu thứ hai trong cùng khoảng thời gian thiếu dung lượng sẽ giữ sự cố ở trạng thái mở. Lần dọn dẹp tiếp theo chỉ đủ điều kiện thực hiện sau khi đã phục hồi và có một đợt giảm dung lượng mới. Quản trị viên có thể tạm dừng luồng và kiểm tra từng lượt gửi riêng lẻ. [Thực thi và phục hồi pipeline](./automation.md)

## Kết nối nguồn sự kiện {#sources}

Nguồn thủ công chấp nhận đầu vào thử nghiệm. Nguồn sự kiện đến chọn một loại sự kiện. Các client Netron đã xác thực gửi sự kiện tới một phiên bản kích hoạt cụ thể, và controller có thể quan sát các sự kiện vòng đời stack trực tiếp trong không gian làm việc của mình. Một controller ngoại tuyến sẽ bỏ lỡ các thông báo phát quảng bá cục bộ. Áp lực ngược (backpressure) trước khi tiếp nhận được controller báo cáo. Nguồn đĩa đọc số byte khả dụng trên hệ thống tệp dưới tài khoản hệ điều hành của controller.

Một sự kiện định danh nút nguồn, loại và các giá trị được đặt tên của nó. Sử dụng **Select fields** để giới hạn dữ liệu đi tới đầu ra. Các nhánh có thể hoạt động độc lập. Controller xác nhận lưu (commit) cùng lúc sự kiện đã xử lý, điều kiện và các ID lượt gửi. Việc gửi lặp lại cùng một sự kiện đã gửi sẽ trả về biên nhận ban đầu. Thay đổi nội dung của sự kiện dưới cùng một định danh sẽ gây ra xung đột.

## Giám sát mạng lưới từ một controller {#mesh}

Chọn **Enrolled node** làm nguồn đĩa. Chọn nút từ fleet registry và đúng điểm gắn kết (mount) được daemon của nút đó báo cáo. Phiên bản sửa đổi sẽ gắn định danh nút, điểm cuối quản lý và khóa máy chủ SSH đã được phê duyệt. Một kết quả đọc mới, đã xác thực sẽ mang ID nút, điểm gắn kết và số byte khả dụng vào đồ thị. Controller đã kích hoạt luồng sở hữu các ngưỡng, thông báo và biên nhận gửi của luồng đó.

Một nút ngang hàng bị ngắt kết nối, điểm gắn kết bị thiếu hoặc khóa máy chủ bị thay đổi sẽ hiển thị dưới dạng lỗi nguồn. Trạng thái ngưỡng trước đó được giữ nguyên cho đến khi có mẫu hợp lệ mới đến. Việc thay thế đăng ký hoặc thay đổi định danh tin cậy của nó đòi hỏi một lượt duyệt mới. Nhiều luồng trên cùng một controller dùng chung một ảnh chụp nhanh (snapshot) của nút ngang hàng trong một lượt lấy mẫu.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Mở **Recent events** trên một luồng đã lưu để xem **Sampling interrupted** và **Sampling resumed**. Quan sát thất bại đầu tiên sẽ mở ra một khoảng trống dữ liệu. Các lần thất bại lặp lại giữ cho khoảng trống đó tiếp tục mở. Khi controller khởi động lại sau khi bỏ qua một chu kỳ, lịch sử cũng xác định thời hạn bị bỏ lỡ. Phép đo hợp lệ tiếp theo sẽ dẫn dắt quyết định. Các giá trị lịch sử nằm trong khoảng trống là không xác định.

Đặt trình giám sát đĩa và pipeline dọn dẹp đã được thẩm định của nó trên chính controller của phân vùng đó khi việc dọn dẹp phải tiếp tục ngay cả khi mạng bị phân mảnh. Để giám sát tập trung, hãy chọn nút ngang hàng đã đăng ký làm nguồn và giữ thông báo trên controller của người vận hành. Việc triển khai và phục hồi toàn đội máy (fleet) có các biên nhận riêng theo từng đích. Mỗi phòng Studio và nhật ký luồng có một controller sở hữu. [Kiến trúc nút và đội máy](./architecture.md)

Để cho phép một controller thứ hai sở hữu một luồng thông báo thủ công, hãy gửi cho nó một bản nháp chưa kích hoạt để duyệt tại chỗ. Quản trị viên ở đích đến sẽ quyết định có kích hoạt nó hay không. [Gửi luồng tới một controller khác](./studio.md#peer-flow-review)

## Mở rộng controller {#components}

Mỗi thành phần khai báo phiên bản, các trường và các cổng đầu ra của nó. Nhà phát triển có thể cài đặt một gói thành phần JSON có giới hạn tại `$OMNITRON_HOME/flow-components.json` và nạp gói đó khi khởi động controller. Kết hợp các phép biến đổi trường tích hợp sẵn cùng một quyết định cuối tùy chọn. Thành phần kết quả sẽ xuất hiện trong trình soạn thảo dành cho người dùng và danh mục MCP của trưởng nhóm. Dấu vân tay (fingerprint) của nó đóng góp vào phiên bản sửa đổi luồng đã được duyệt.

Ví dụ, một thành phần **Disk reserve** có thể chọn `freeBytes` và áp dụng ngưỡng với các giá trị sàn và phục hồi do người vận hành định nghĩa. Nó cung cấp cùng các cổng **low** và **recovered** trong mọi dự án. Một gói bị lỗi định dạng sẽ tạo ra thông báo chẩn đoán trong khi các thành phần tích hợp sẵn vẫn khả dụng. Registry có phiên bản cũng khả dụng cho các máy chủ tùy chỉnh thông qua `@omnitron-dev/omnitron/flows`. [Làm việc với nhóm Studio](./studio.md#team-room)
