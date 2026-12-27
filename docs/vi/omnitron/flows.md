---
id: "vi/omnitron/flows"
slug: "/vi/docs/omnitron/flows"
title: "Luồng sự kiện"
description: "Giám sát máy chủ, mô hình hóa các quyết định và điều phối thông báo, tác vụ bảo trì đã được rà soát hoặc công việc cho thành viên Studio."
locale: "vi"
canonicalId: "omnitron/flows"
canonicalSha256: "28947abbf91eafe4"
---

# Luồng sự kiện {#event-flows}

Một luồng biến một quan sát thành một quyết định trên bộ điều khiển sở hữu không gian làm việc. Quản trị viên có thể vẽ luồng này trong **Flows**. Trưởng nhóm Studio có thể đề xuất đồ thị tương tự trong phòng nhóm. Cả hai đều mở trong cùng một trình soạn thảo, với cùng danh mục thành phần, trình xác thực và bản xem trước sự kiện mẫu.

:::info{title="Xem trước tương tác"}
Hãy thử trình giám sát đĩa bên dưới với một sự kiện mẫu trước khi kích hoạt luồng trên máy chủ.
:::

Điểm đầu vào công khai `@omnitron-dev/omnitron/flows` cung cấp các kiểu đồ thị, bộ xác thực, sổ đăng ký và bộ đánh giá xem trước được trình soạn thảo sử dụng. Bản xem trước tính toán các nút đã đi qua và các hiệu ứng đề xuất. Việc kích hoạt cho phép bộ điều khiển thực thi các hiệu ứng đó. [Chỉ mục API](../reference/api-index.mdx)

## Xây dựng trình giám sát dung lượng đĩa {#disk-space}

Bắt đầu với mẫu giám sát dung lượng đĩa. Chọn một phân vùng trên bộ điều khiển, đặt khoảng thời gian kiểm tra rồi nhập ngưỡng thấp và ngưỡng khôi phục cao hơn. Các đầu ra mặc định sẽ ghi lại một thông báo cục bộ khi dung lượng xuống thấp và một thông báo khác khi khôi phục.

Ví dụ được ghi lại bên dưới chuyển sang trạng thái thấp khi dưới 10 GiB và khôi phục ở mức 12 GiB. Di chuyển qua các quan sát để xem khi nào một hành động cần được thực hiện. Các mẫu này đã được đánh giá bởi công cụ luồng của Omnitron.

<DiskFlowTrace hydrate="visible" locale="vi" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Chọn nguồn, nhập một sự kiện mẫu và kiểm tra các kết nối được tô sáng. Bản xem trước liệt kê dữ liệu và các hiệu ứng sẽ đi tới từng đích. Lưu bản nháp, kiểm tra không gian làm việc đích và kích hoạt bản sửa đổi đã được rà soát của nó. Bộ điều khiển ghi lại các quan sát và lượt phân phối tiếp theo vào lịch sử cục bộ của mình. Người vận hành dự án có thể xem trước đề xuất của nhóm và sử dụng **Gửi để quản trị viên rà soát** để chia sẻ định nghĩa đó với các quản trị viên của bộ điều khiển này. Dự án và stack xác định nơi bản nháp xuất hiện và những hành động nào nó có thể nhắm tới. Người vận hành nhận được biên nhận cho bản sửa đổi đó. Phòng riêng, các cuộc hội thoại với nhà cung cấp và trình kết nối vẫn thuộc về nhóm. Quản trị viên mở bản nháp đã gửi trong không gian làm việc đích và rà soát trước khi kích hoạt.

## Chọn một hành động {#actions}

| Thành phần | Kết quả |
| --- | --- |
| Thông báo cục bộ | Ghi lại một thông báo hiển thị cho người vận hành trong không gian làm việc của luồng. |
| Giao tác vụ Studio | Gửi công việc được cấu hình tới nhóm và thành viên cụ thể. Lượt phân phối sẽ xác định lượt thực thi tạo ra. |
| Yêu cầu rà soát pipeline | Chuẩn bị bản sửa đổi pipeline đã chọn để quản trị viên kiểm tra. |
| Chạy pipeline phát hành đã phê duyệt | Khởi chạy pipeline bảo trì dự án đã ghim bằng các bước phát hành cục bộ có giới hạn. Chỉ số đĩa và thông điệp đầu vào không bao giờ trở thành tham số lệnh. |

Để tự động hóa việc dọn dẹp, trước tiên hãy xuất bản và thẩm định một tác vụ bảo trì dự án biết rõ dữ liệu nào thuộc quyền sở hữu của nó. Gắn pipeline phát hành cục bộ và bản sửa đổi của tác vụ đó vào nhánh ngưỡng thấp. Tín hiệu thứ hai trong cùng khoảng thời gian thiếu dung lượng sẽ giữ sự cố ở trạng thái mở. Lượt dọn dẹp tiếp theo chỉ đủ điều kiện chạy sau khi khôi phục và xảy ra một đợt sụt giảm mới. Quản trị viên có thể tạm dừng luồng và kiểm tra từng lượt phân phối riêng lẻ. [Thực thi và khôi phục pipeline](./automation.md)

## Kết nối nguồn sự kiện {#sources}

Nguồn thủ công chấp nhận đầu vào thử nghiệm. Nguồn sự kiện đến chọn một loại sự kiện. Các client Netron đã xác thực gửi sự kiện tới một lượt kích hoạt cụ thể, và bộ điều khiển có thể quan sát trực tiếp các sự kiện vòng đời stack trong không gian làm việc của nó. Bộ điều khiển ngoại tuyến sẽ bỏ lỡ các thông báo phát quảng bá cục bộ. Áp lực ngược trước khi tiếp nhận được bộ điều khiển báo cáo. Nguồn đĩa đọc số byte khả dụng của hệ thống tệp dưới tài khoản hệ điều hành của bộ điều khiển.

Một sự kiện xác định nút nguồn, loại sự kiện và các giá trị có tên của nó. Sử dụng **Chọn trường** để giới hạn dữ liệu đi tới đầu ra. Các nhánh có thể hành động độc lập. Bộ điều khiển ghi nhận đồng thời sự kiện đã xử lý, điều kiện và các ID phân phối. Việc gửi lại cùng một sự kiện đã nộp sẽ trả về biên nhận ban đầu. Thay đổi nội dung của sự kiện dưới cùng một danh tính sẽ phát sinh xung đột.

## Giám sát mesh từ một bộ điều khiển {#mesh}

Chọn **Nút đã đăng ký** làm nguồn đĩa. Chọn nút từ sổ đăng ký cụm máy và điểm gắn kết chính xác do daemon của nút đó báo cáo. Bản sửa đổi gắn kết định danh nút, điểm cuối quản lý và khóa máy chủ SSH đã được phê duyệt. Một chỉ số mới đã xác thực sẽ mang ID nút, điểm gắn kết và số byte khả dụng vào đồ thị. Bộ điều khiển đã kích hoạt luồng sẽ sở hữu các ngưỡng, thông báo và biên nhận phân phối của luồng đó.

Một nút ngang hàng bị ngắt kết nối, điểm gắn kết bị thiếu hoặc khóa máy chủ bị thay đổi sẽ hiển thị dưới dạng lỗi nguồn. Trạng thái ngưỡng trước đó được giữ nguyên cho đến khi có mẫu hợp lệ. Việc thay thế đăng ký hoặc thay đổi danh tính tin cậy của nút đòi hỏi một lần rà soát mới. Nhiều luồng trên cùng một bộ điều khiển sẽ dùng chung một ảnh chụp nút ngang hàng trong một lượt lấy mẫu.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Mở **Sự kiện gần đây** trên một luồng đã lưu để xem **Gián đoạn lấy mẫu** và **Tiếp tục lấy mẫu**. Quan sát thất bại đầu tiên sẽ mở ra một khoảng trống dữ liệu. Các lần thất bại lặp lại tiếp tục giữ khoảng trống đó mở. Khi bộ điều khiển khởi động lại sau khi bỏ qua một chu kỳ, lịch sử cũng xác định thời hạn bị bỏ lỡ. Phép đo hợp lệ tiếp theo sẽ dẫn dắt quyết định. Các giá trị lịch sử nằm trong khoảng trống là không xác định.

Đặt trình giám sát đĩa và pipeline dọn dẹp đã được thẩm định của nó trên chính bộ điều khiển của phân vùng khi việc dọn dẹp phải tiếp tục ngay cả khi xảy ra phân mảnh mạng. Để giám sát tập trung, hãy chọn nút ngang hàng đã đăng ký làm nguồn và giữ các thông báo trên bộ điều khiển của người vận hành. Việc triển khai và khôi phục trên cụm máy có các biên nhận riêng theo từng đích. Mỗi phòng Studio và nhật ký luồng có một bộ điều khiển sở hữu duy nhất. [Kiến trúc nút và cụm máy](./architecture.md)

Để một bộ điều khiển thứ hai sở hữu luồng thông báo thủ công, hãy gửi cho nó một bản nháp chưa kích hoạt để rà soát cục bộ. Quản trị viên tại đích sẽ quyết định có kích hoạt nó hay không. [Gửi luồng tới một bộ điều khiển khác](./studio.md#peer-flow-review)

## Mở rộng bộ điều khiển {#components}

Mỗi thành phần khai báo phiên bản, các trường và các cổng đầu ra của nó. Nhà phát triển có thể cài đặt một gói thành phần JSON có giới hạn tại `$OMNITRON_HOME/flow-components.json` và nạp nó khi bộ điều khiển khởi động. Kết hợp các phép biến đổi trường tích hợp sẵn cùng một quyết định cuối tùy chọn. Thành phần tạo ra sẽ xuất hiện trong trình soạn thảo cho người dùng và danh mục MCP của trưởng nhóm. Dấu vân tay của nó góp phần vào bản sửa đổi luồng đã được rà soát.

Ví dụ, thành phần **Dự trữ đĩa** có thể chọn `freeBytes` và áp dụng ngưỡng với các giá trị sàn và giá trị khôi phục do người vận hành xác định. Nó cung cấp cùng các cổng **low** và **recovered** trong mọi dự án. Một gói bị lỗi định dạng sẽ tạo ra thông báo chẩn đoán trong khi các thành phần tích hợp sẵn vẫn khả dụng. Sổ đăng ký có phiên bản cũng khả dụng cho các máy chủ tùy chỉnh thông qua `@omnitron-dev/omnitron/flows`. [Làm việc với nhóm Studio](./studio.md#team-room)

## API luồng theo chương trình — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Xác thực, biên dịch và xem trước các luồng ngoại tuyến mà không cần khởi chạy daemon bằng
`@omnitron-dev/omnitron/flows` (đồ thị hỗ trợ tối đa `maxFlowNodes` = `64`
nút không chu trình và `128` cạnh):

```typescript
import {
  diskSpaceFlow,
  validateFlow,
  compileFlow,
  evaluateFlow,
  validateFlowEvent,
  isNativeFlowEvent,
  defaultFlowRegistry,
  flowCatalog,
  checkFlowConfig,
  maxFlowNodes,
  type FlowEvent,
} from '@omnitron-dev/omnitron/flows';

const GiB = 1024 ** 3;
const flow = diskSpaceFlow('/', 10 * GiB, 12 * GiB, 60_000);
validateFlow(flow, defaultFlowRegistry);

const run = compileFlow(flow, defaultFlowRegistry);
const sample: FlowEvent = {
  id: 'sample-1',
  source: 'disk',
  type: 'host.disk.sample',
  data: { freeBytes: 8 * GiB, totalBytes: 100 * GiB },
};
validateFlowEvent(sample);

const preview = run(sample);
// preview.visited -> ['disk', 'threshold', 'low']
// preview.effects -> [{ nodeId: 'low', kind: 'notification', ... }]
// evaluateFlow(flow, sample, preview.state) evaluates one-shot with carried state.
```

| Thành phần xuất | Vai trò |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Xây dựng trình giám sát đĩa bốn nút tiêu chuẩn (`host.disk@1` → `logic.threshold@1` → hai nhánh `output.notify@1`) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Xác thực cấu trúc, giới hạn nút (`maxFlowNodes = 64`), tính không chu trình và lược đồ trường theo từng thành phần |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Biên dịch chỉ mục kề một lần hoặc chạy bản xem trước một lần trả về `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Xác thực định danh sự kiện/giới hạn dữ liệu vô hướng (tối đa 32 khóa, 16 KiB) và kiểm tra các loại sự kiện daemon dành riêng (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Đăng ký các thành phần có phiên bản tùy chỉnh (`name@version`) và kiểm tra các bộ mô tả nút khả dụng (`FlowNodeDescriptor`) |
